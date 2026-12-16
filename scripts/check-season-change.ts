import assert from "node:assert/strict";

import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import { carryOverOf } from "../sports/speedway/sim/season-change/carry-over";
import { dealGroups } from "../sports/speedway/sim/season-change/groups";
import type { ClubPlacing } from "../sports/speedway/sim/season-change/movement";
import { planNextSeason } from "../sports/speedway/sim/season-change/plan";
import {
  bandOf,
  PROGRESSION_SKILLS,
  progressRider,
  progressRiders,
  SKILL_MAX,
  SKILL_MIN,
  type ProgressionRider,
} from "../sports/speedway/sim/season-change/progression";
import { carrySquad, type SquadCandidate } from "../sports/speedway/sim/season-change/squads";

const rider = (id: string, age: number, skill = 70): ProgressionRider => ({
  id,
  age,
  strength: skill,
  technique: skill,
  fighting: skill,
  reflex: skill,
  condition: skill,
});

assert.deepEqual(
  [bandOf(16), bandOf(23)].map((b) => [b.min, b.max]),
  [
    [1, 4],
    [1, 4],
  ],
);
assert.deepEqual(
  [bandOf(24), bandOf(32)].map((b) => [b.min, b.max]),
  [
    [-1, 1],
    [-1, 1],
  ],
);
assert.deepEqual(
  [bandOf(33), bandOf(40)].map((b) => [b.min, b.max]),
  [
    [-3, 0],
    [-3, 0],
  ],
);

for (const [age, min, max] of [
  [20, 1, 4],
  [28, -1, 1],
  [35, -3, 0],
] as const) {
  const seen = new Set<number>();
  for (let i = 0; i < 400; i++) {
    const before = rider(`r${i}`, age);
    const after = progressRider(before, "t");
    assert.equal(after.age, age + 1, "age +1");
    for (const skill of PROGRESSION_SKILLS) {
      const change = after[skill] - before[skill];
      assert.ok(
        change >= min && change <= max,
        `age ${age}: change ${change} outside ${min}..${max}`,
      );
      seen.add(change);
    }
  }
  assert.equal(seen.size, max - min + 1, `age ${age}: every value of the band appears`);
}

const edge = progressRider(rider("edge", 18, SKILL_MAX), "t");
assert.ok(
  PROGRESSION_SKILLS.every((s) => edge[s] <= SKILL_MAX),
  "skills stay below the maximum",
);
const low = progressRider(rider("low", 40, SKILL_MIN), "t");
assert.ok(
  PROGRESSION_SKILLS.every((s) => low[s] >= SKILL_MIN),
  "skills stay above the minimum",
);

const list = [rider("a", 20), rider("b", 30), rider("c", 36)];
const forward = progressRiders(list, "season-2:progression");
const backward = progressRiders([...list].reverse(), "season-2:progression").reverse();
assert.deepEqual(forward, backward, "a rider's change does not depend on the order of the list");
assert.notDeepEqual(
  forward,
  progressRiders(list, "other-seed"),
  "another seed gives other numbers",
);
assert.equal(list[0]!.age, 20, "input is not changed");

const two = [
  { id: "A", size: 3 },
  { id: "B", size: 3 },
];
const dealt = dealGroups(["1", "2", "3", "4", "5", "6"], two);
assert.deepEqual(
  ["1", "2", "3", "4", "5", "6"].map((id) => dealt.get(id)),
  ["A", "B", "B", "A", "A", "B"],
  "snake order",
);
assert.throws(() => dealGroups(["1", "2", "3"], two), /groups of 6/);

const place = (teamIds: string[]) => teamIds.map((teamId, i) => ({ place: i + 1, teamId }));
const competition = (id: string, kind: string, teamIds: string[], complete = true) => ({
  id,
  name: id,
  kind,
  scope: "club",
  complete,
  places: complete ? place(teamIds) : [],
  riderStats: [],
});
const archive = {
  v: 1,
  seasonId: "t",
  competitions: [
    competition("top", "league", ["A", "B", "C", "D"]),
    competition("low", "league", ["E", "F", "G", "H", "I", "J"]),
    competition("individual-gp-junior", "grand-prix", ["j1", "j2", "j3", "j4"]),
    competition("individual-gp-open", "grand-prix", ["o1", "o2", "o3", "o4"]),
    competition("cup-supercup", "supercup", ["B", "A"]),
  ],
  notCovered: [],
  medals: [],
  riders: [],
} as unknown as SeasonArchive;

const ages: Record<string, number> = { j1: 19, j2: 22, j3: 21, j4: 18 };
const rules = { ageNext: (id: string) => ages[id] ?? 30, juniorMaxAge: 21 };
assert.deepEqual(carryOverOf(archive, rules), {
  // j2 is too old for the junior division: out, and j4 does NOT take his place (the GPE does).
  grandPrixTop: { junior: ["j1", "j3"], open: ["o1", "o2", "o3"] },
  grandPrixDropped: ["j2"],
  superCupDefender: "B",
});
const unfinished = {
  ...archive,
  competitions: archive.competitions.map((c) =>
    c.id === "cup-supercup" ? { ...c, complete: false } : c,
  ),
} as SeasonArchive;
assert.throws(() => carryOverOf(unfinished, rules), /not finished/);

const clubs: ClubPlacing[] = [
  ...["A", "B", "C", "D"].map((id) => ({ id, leagueId: "top" })),
  ...["E", "F", "G", "H", "I", "J"].map((id) => ({ id, leagueId: "low" })),
];
const plan = planNextSeason({
  archive,
  leagues: [
    { id: "top", level: 1, groups: [{ id: "main", size: 4 }] },
    {
      id: "low",
      level: 2,
      groups: [
        { id: "X", size: 3 },
        { id: "Y", size: 3 },
      ],
    },
  ],
  movement: [
    { from: "top", to: "low", ranks: [4, 4] },
    { from: "low", to: "top", ranks: [1, 1] },
  ],
  clubs,
  riders: [
    rider("r1", 20),
    rider("r2", 30),
    rider("j1", 18),
    rider("j2", 21),
    rider("j3", 20),
  ],
  progressionSeed: "t",
  juniorMaxAge: 21,
});

const members = (league: string) =>
  plan.clubs.filter((c) => c.leagueId === league).map((c) => c.id);
assert.deepEqual(members("top"), ["A", "B", "C", "E"]);
assert.deepEqual(members("low"), ["D", "F", "G", "H", "I", "J"]);
assert.deepEqual(
  plan.clubs.filter((c) => c.leagueId === "low").map((c) => c.group),
  ["X", "Y", "Y", "X", "X", "Y"],
);
assert.ok(plan.clubs.filter((c) => c.leagueId === "top").every((c) => c.group === undefined));
assert.deepEqual(
  plan.clubRanking.slice(0, 5),
  ["A", "B", "C", "D", "E"],
  "level first, then place",
);
assert.deepEqual(
  plan.riders.map((r) => r.age),
  [21, 31, 19, 22, 21],
);
assert.deepEqual(
  plan.carryOver.grandPrixTop.junior,
  ["j1", "j3"],
  "j2 turns 22: out of the junior top 3",
);
assert.deepEqual(plan.carryOver.grandPrixDropped, ["j2"]);

const pool: SquadCandidate[] = [
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `x${i}`,
    nation: "X",
    age: 25,
    rating: 80 - i,
  })),
  { id: "y1", nation: "X", age: 19, rating: 60 },
  { id: "y2", nation: "X", age: 18, rating: 70 },
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `j${i}`,
    nation: "X",
    age: 20,
    rating: 50 - i,
  })),
  { id: "other", nation: "Z", age: 20, rating: 99 },
];
const rules5 = { size: 10, juniorMaxAge: 21 };
const openSaved = ["x3", "x1", "x0", "x2", "x4", "x5", "x6", "x7", "x8", "x9"];
assert.deepEqual(carrySquad(openSaved, pool, "X", "open", rules5)!.riderIds, openSaved);
const junior = carrySquad(["y1", "x0", "x1"], pool, "X", "junior", rules5)!;
assert.equal(junior.riderIds.length, 10);
assert.deepEqual([junior.kept, junior.added], [1, 9]);
assert.equal(junior.riderIds[0], "y1", "kept riders keep their place");
assert.ok(junior.riderIds.includes("y2"), "the best eligible junior is added");
assert.ok(junior.riderIds.every((id) => !id.startsWith("x")), "nobody over the age limit");
assert.equal(new Set(junior.riderIds).size, 10, "no duplicates");
const mixed = carrySquad(["other", "ghost", "x0"], pool, "X", "open", rules5)!;
assert.deepEqual([mixed.kept, mixed.added], [1, 9]);
assert.equal(carrySquad([], pool, "Z", "open", rules5), null);

console.log("check-season-change: OK");
