import assert from "node:assert/strict";

import {
  CLASSIC_15,
  createRng,
  finishMatch,
  getFormat,
  heatCount,
  heatStarts,
  helmetsOf,
  isNominatedHeat,
  matchScore,
  rankTeam,
  riderPoints,
  setNextHeat,
  validateSubstitution,
  type EngineRider,
  type GateDef,
  type HeatRiderResult,
  type MatchFormat,
  type MatchSetup,
  type PlayedHeat,
  type Side,
  type Substitution,
  type SubstitutionCheck,
} from "../sports/speedway/engine/v1";
import type { Fixture } from "../sports/speedway/data/schema";
import { CUP_DEFINITION, SEASON_FIXTURES } from "../sports/speedway/data/season";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import { matchCapabilities } from "../sports/speedway/sim/match-capabilities";
import { formatOfCompetition, squadRulesOf } from "../sports/speedway/sim/match-format";
import {
  newStoredMatch,
  RIDER_BY_ID,
  setupOf as setupOfStored,
} from "../sports/speedway/sim/match-setup";
import { computeRiderStats } from "../sports/speedway/sim/stats";
import { applySubstitutions } from "../sports/speedway/sim/substitution-draft";

/**
 * Nation League match format (docs/match-format/nation-league.md) against the registry.
 * Pure: no api/*, no stored matches. Parts are added by the deliveries:
 * 1 table (here), 2 nominated heats, 3 substitutions, 4 full match.
 */

// ---------- Part 1: table ----------

/** Copied from docs/match-format/nation-league.md, NOT from the code. Tracks A-D. Shirts 1-7 home, 9-15 away. */
/** Copied from docs/match-format/nation-league.md, NOT from the code. Tracks A-D. Shirts 9-15 home, 1-7 away. */
const DOC_TABLE: [number, number, number, number][] = [
  [9, 1, 10, 2],
  [11, 3, 12, 4],
  [5, 13, 6, 14],
  [3, 9, 4, 10],
  [12, 5, 11, 6],
  [13, 2, 14, 1],
  [10, 6, 9, 5],
  [1, 11, 2, 12],
  [14, 4, 13, 3],
  [2, 12, 5, 9],
  [6, 14, 3, 11],
  [4, 10, 1, 13],
];
const DOC_NOMINATED: Record<number, [number, number]> = { 13: [5, 6], 14: [3, 4], 15: [1, 2] };

const format = getFormat("nation-league");
assert.equal(format.id, "nation-league");
assert.equal(format.squadSize, 7, "squad size");
assert.equal(heatCount(format), 15, "heat count");
assert.equal(format.nominated.rule, "nation-ranking");

const isSlot = (gate: GateDef): gate is Extract<GateDef, { slot: number }> => "slot" in gate;

// Shirt numbers: away 1-7, home 9-15, never 8 or 16.
for (let slot = 1; slot <= 7; slot++) {
  assert.equal(format.shirtNumber("away", slot), slot, `away shirt of slot ${slot}`);
  assert.equal(format.shirtNumber("home", slot), slot + 8, `home shirt of slot ${slot}`);
}

const rides: Record<"home" | "away", Map<number, number>> = { home: new Map(), away: new Map() };

DOC_TABLE.forEach((row, index) => {
  const number = index + 1;
  const def = format.heats[index]!;
  assert.equal(def.length, 4, `heat ${number}: 4 gates`);
  assert.ok(!isNominatedHeat(format, number), `heat ${number} must be a regular heat`);

  const riders = new Set<string>();
  let homeCount = 0;
  def.forEach((gate, g) => {
    assert.ok(isSlot(gate), `heat ${number} gate ${g + 1}: planned slot expected`);
    if (!isSlot(gate)) return;

    const shirt = row[g]!;
    const side = shirt >= 9 ? "home" : "away";
    const slot = shirt >= 9 ? shirt - 8 : shirt;
    assert.deepEqual(
      gate,
      { side, slot },
      `heat ${number} track ${"ABCD"[g]}: table says ${shirt}`,
    );
    assert.equal(
      format.shirtNumber(gate.side, gate.slot),
      shirt,
      `heat ${number} track ${"ABCD"[g]}: shirt number`,
    );
    assert.ok(gate.slot >= 1 && gate.slot <= 6, `heat ${number}: reserve (slot 7) in the table`);

    riders.add(`${gate.side}:${gate.slot}`);
    if (gate.side === "home") homeCount++;
    rides[gate.side].set(gate.slot, (rides[gate.side].get(gate.slot) ?? 0) + 1);
  });

  assert.equal(riders.size, 4, `heat ${number}: a rider twice in one heat`);
  assert.equal(homeCount, 2, `heat ${number}: 2 home and 2 away riders`);
  // The pattern of sides on tracks A-D is HAHA or AHAH.
  const pattern = def.map((gate) => (gate.side === "home" ? "H" : "A")).join("");
  assert.ok(pattern === "HAHA" || pattern === "AHAH", `heat ${number}: pattern ${pattern}`);
});

for (const side of ["home", "away"] as const) {
  for (let slot = 1; slot <= 6; slot++) {
    assert.equal(rides[side].get(slot), 4, `${side} slot ${slot} should ride 4 regular heats`);
  }
  assert.equal(rides[side].get(7) ?? 0, 0, `${side} reserve (slot 7) must not be in the table`);
  assert.equal(rides[side].size, 6, `${side}: only slots 1-6 in the table`);
}

// Heats 13-15: nominated, the same gate layout, the ranking after heat 12.
for (const [heat, ranks] of Object.entries(DOC_NOMINATED)) {
  const number = Number(heat);
  assert.ok(isNominatedHeat(format, number), `heat ${number} must be nominated`);
  const def = format.nominated.heats[number]!;
  assert.deepEqual([...def.ranks], ranks, `heat ${number}: ranks`);
  assert.equal(def.rankAfter, 12, `heat ${number}: ranking after heat 12`);
  assert.equal(def.pick, "all", `heat ${number}: pick`);
  assert.deepEqual(
    format.heats[number - 1],
    [
      { side: "home", nominated: 0 },
      { side: "away", nominated: 0 },
      { side: "home", nominated: 1 },
      { side: "away", nominated: 1 },
    ],
    `heat ${number}: tracks (higher rank inner, home A and C, away B and D)`,
  );
}
assert.deepEqual(Object.keys(format.nominated.heats).map(Number), [13, 14, 15], "nominated heats");

// Registry.
assert.throws(() => getFormat("no-such-format"), /Unknown match format "no-such-format"/);
assert.equal(getFormat("classic-15"), CLASSIC_15);

// The club league keeps its layout: gates 1-2 home, 3-4 away, heats 14-15 nominated (its hashes: check-match-format-league.ts).
const classic: MatchFormat = CLASSIC_15;
assert.equal(heatCount(classic), 15);
classic.heats.forEach((def, i) => {
  assert.deepEqual(
    def.map((gate) => gate.side),
    ["home", "home", "away", "away"],
    `classic-15 heat ${i + 1}: sides by gate`,
  );
});
assert.deepEqual(Object.keys(classic.nominated.heats).map(Number), [14, 15]);

// Helmets follow the side: home red and blue, away white and yellow, in gate order (any gate layout).
for (let number = 1; number <= 15; number++) {
  const sides = format.heats[number - 1]!.map((gate) => gate.side);
  const helmets = helmetsOf(sides);
  sides.forEach((side, g) => {
    assert.ok(
      (side === "home" ? ["red", "blue"] : ["white", "yellow"]).includes(helmets[g]!),
      `heat ${number} track ${"ABCD"[g]}: helmet ${helmets[g]} for ${side}`,
    );
  });
  assert.equal(new Set(helmets).size, 4, `heat ${number}: four different helmets`);
}

console.log("check-match-format-nation: part 1 (table) OK");

// ---------- Part 2: nominated heats ----------

const mkRider = (id: string): EngineRider => ({
  id,
  strength: 50,
  technique: 50,
  fighting: 50,
  reflex: 50,
  condition: 50,
  form: 100,
});
const squadOf = (prefix: "H" | "A") =>
  Array.from({ length: 7 }, (_, i) => mkRider(`${prefix}${i + 1}`));

const setupOf = (substitutions?: MatchSetup["substitutions"]): MatchSetup => ({
  seed: "nation-check",
  conditions: { trackLength: 340, surface: "medium", weather: "sun" },
  home: squadOf("H"),
  away: squadOf("A"),
  format,
  ...(substitutions ? { substitutions } : {}),
});

const shuffled = (rng: () => number): number[] => {
  const p = [1, 2, 3, 4];
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return p;
};

// --- rankTeam on hand-made heats (it reads only riderId, side, position and points, so the heats need not be valid) ---

const POINTS = [3, 2, 1, 0];
type Entry = { id: string; position: number; slot: number };
const entry = (id: string, position: number, slot = Number(id.slice(1))): Entry => ({
  id,
  position,
  slot,
});

function fakeHeat(number: number, entries: Entry[]): PlayedHeat {
  const riders = entries.map((e, i): HeatRiderResult => ({
    riderId: e.id,
    side: e.id.startsWith("H") ? "home" : "away",
    slot: e.slot,
    gate: (i % 4) + 1,
    helmet: "red",
    laps: [],
    time: null,
    position: e.position,
    points: POINTS[e.position - 1]!,
    bonus: false,
  }));
  const sum = (side: Side) =>
    riders.filter((r) => r.side === side).reduce((s, r) => s + r.points, 0);
  return {
    number,
    nominated: false,
    source: "set",
    time: null,
    homePoints: sum("home"),
    awayPoints: sum("away"),
    riders,
  };
}

/** One heat per result: { H3: [1, 4] } = rider H3 finished 1st in one heat and 4th in another. */
const fromSpec = (spec: Record<string, number[]>): PlayedHeat[] =>
  Object.entries(spec)
    .flatMap(([id, positions]) => positions.map((position) => entry(id, position)))
    .map((e, i) => fakeHeat(i + 1, [e]));

const homeSquad = squadOf("H");
const rank = (heats: PlayedHeat[], statusCounts?: ReadonlyMap<string, number>) =>
  rankTeam(heats, "home", homeSquad, statusCounts);

// No ties (and the other side's points do not matter).
assert.deepEqual(
  rank(
    fromSpec({
      H6: [1, 1],
      H5: [1, 2],
      H4: [1, 3],
      H3: [1, 4],
      H2: [2, 4],
      H1: [3, 4],
      A1: [1, 1, 1],
    }),
  ),
  [6, 5, 4, 3, 2, 1],
  "no ties",
);
// Tie on points (3 each), decided by the number of 1st places.
assert.deepEqual(rank(fromSpec({ H1: [2, 3], H2: [1, 4] })), [2, 1, 3, 4, 5, 6], "tie: firsts");
// Tie on points and firsts, decided by 2nd places.
assert.deepEqual(rank(fromSpec({ H4: [2, 3], H3: [3, 3, 3] })), [4, 3, 1, 2, 5, 6], "tie: seconds");
// Tie down to the 4th places (more is better): H6 would lose to H5 on the number alone.
assert.deepEqual(rank(fromSpec({ H6: [3, 3, 4], H5: [3, 3] })), [6, 5, 1, 2, 3, 4], "tie: fourths");
// Total tie: the lower number is higher.
assert.deepEqual(rank(fromSpec({ H2: [2], H5: [2] })), [2, 5, 1, 3, 4, 6], "tie: number");
// Statuses of a heat not finished (fewer is better) come after the places and before the number.
assert.deepEqual(rank(fromSpec({ H3: [2], H4: [2] })), [3, 4, 1, 2, 5, 6], "statuses: none");
assert.deepEqual(
  rank(fromSpec({ H3: [2], H4: [2] }), new Map([["H3", 1]])),
  [4, 3, 1, 2, 5, 6],
  "statuses: H3 has one",
);
// The reserve is never ranked.
const withReserve = rank(fromSpec({ H7: [1, 1, 1, 1], H1: [3] }));
assert.deepEqual(withReserve, [1, 2, 3, 4, 5, 6], "reserve is not ranked");
// Points go to the rider who rode: the reserve for slot 3 and a tactical rider for slot 4.
assert.deepEqual(
  rank([fakeHeat(1, [entry("H7", 1, 3)]), fakeHeat(2, [entry("H6", 1, 4)])]),
  [6, 1, 2, 3, 4, 5],
  "points of substitutes",
);

// --- reference ranking, written separately from rankTeam ---

function refRank(heats: PlayedHeat[], side: Side, squad: EngineRider[]): number[] {
  const rows = squad.slice(0, 6).map((r, i) => {
    const mine = heats
      .flatMap((h) => h.riders)
      .filter((x) => x.side === side && x.riderId === r.id);
    const count = (p: number) => mine.filter((x) => x.position === p).length;
    return {
      slot: i + 1,
      key: [mine.reduce((s, x) => s + x.points, 0), count(1), count(2), count(3), count(4)],
    };
  });
  rows.sort((a, b) => {
    for (let k = 0; k < 5; k++) if (a.key[k] !== b.key[k]) return b.key[k]! - a.key[k]!;
    return a.slot - b.slot;
  });
  return rows.map((r) => r.slot);
}

const playRegular = (setup: MatchSetup, rng: () => number): PlayedHeat[] => {
  const heats: PlayedHeat[] = [];
  for (let i = 0; i < 12; i++) heats.push(setNextHeat(setup, heats, shuffled(rng)));
  return heats;
};

/** Gates of a nominated heat: home higher, away higher, home lower, away lower (tracks A, B, C, D). */
function expectedStarts(number: number, after12: PlayedHeat[], setup: MatchSetup) {
  const def = format.nominated.heats[number]!;
  const home = refRank(after12, "home", setup.home);
  const away = refRank(after12, "away", setup.away);
  const [r0, r1] = [def.ranks[0] - 1, def.ranks[1] - 1];
  return [
    ["home", home[r0]!],
    ["away", away[r0]!],
    ["home", home[r1]!],
    ["away", away[r1]!],
  ];
}

// Projection before any heat is played: everybody ties, so the numbers decide.
{
  const setup = setupOf();
  const at = (n: number) => heatStarts(setup, [], n).map((s) => [s.side, s.slot]);
  assert.deepEqual(
    at(13),
    [
      ["home", 5],
      ["away", 5],
      ["home", 6],
      ["away", 6],
    ],
    "projection heat 13",
  );
  assert.deepEqual(
    at(14),
    [
      ["home", 3],
      ["away", 3],
      ["home", 4],
      ["away", 4],
    ],
    "projection heat 14",
  );
  assert.deepEqual(
    at(15),
    [
      ["home", 1],
      ["away", 1],
      ["home", 2],
      ["away", 2],
    ],
    "projection heat 15",
  );
}

// The reserve rides a regular heat through a substitution: no points for the replaced rider, never nominated.
{
  const reserveH = mkRider("H7");
  const setup = setupOf({ 2: { 1: { rider: reserveH, kind: "normal" } } });
  assert.deepEqual(
    heatStarts(setup, [], 2).map((s) => [s.side, s.slot, s.substitute?.rider.id ?? null]),
    [
      ["home", 3, "H7"],
      ["away", 3, null],
      ["home", 4, null],
      ["away", 4, null],
    ],
    "heat 2 with the reserve for slot 3",
  );
  const played = playRegular(setup, createRng("nation-reserve"));
  assert.equal(played[1]!.riders.find((r) => r.gate === 1)!.riderId, "H7", "reserve rode heat 2");
  assert.equal(played[1]!.riders.find((r) => r.gate === 1)!.slot, 3, "the reserve took slot 3");
  const ranked = rankTeam(played, "home", setup.home);
  assert.ok(!ranked.includes(7), "reserve must not be in the ranking");
  for (const n of [13, 14, 15]) {
    for (const s of heatStarts(setup, played, n)) {
      assert.ok(
        s.slot <= 6 && !s.substitute,
        `heat ${n}: the reserve is not nominated without a substitution`,
      );
    }
  }
}

// Property test: 200 random runs (every 5th with substitutions of the reserves).
for (let n = 0; n < 200; n++) {
  const rng = createRng(`nation-prop:${n}`);
  const setup = setupOf(
    n % 5 === 0
      ? {
          2: { 1: { rider: mkRider("H7"), kind: "normal" } },
          9: { 4: { rider: mkRider("A7"), kind: "normal" } },
        }
      : undefined,
  );
  const played = playRegular(setup, rng);
  const after12 = [...played];

  for (const side of ["home", "away"] as const) {
    const squad = side === "home" ? setup.home : setup.away;
    const ranked = rankTeam(played, side, squad);
    assert.deepEqual(
      [...ranked].sort((a, b) => a - b),
      [1, 2, 3, 4, 5, 6],
      `run ${n} ${side}: permutation of 1-6`,
    );
    assert.deepEqual(ranked, refRank(played, side, squad), `run ${n} ${side}: ranking`);
  }

  const nominatedRides: Record<Side, Map<number, number>> = { home: new Map(), away: new Map() };
  for (const number of [13, 14, 15]) {
    const starts = heatStarts(setup, played, number);
    // The pair comes from the ranking after heat 12, whatever happened in the nominated heats before.
    assert.deepEqual(
      starts.map((s) => [s.side, s.slot]),
      expectedStarts(number, after12, setup),
      `run ${n} heat ${number}: pairs and tracks`,
    );
    assert.equal(
      new Set(starts.map((s) => `${s.side}:${s.slot}`)).size,
      4,
      `run ${n} heat ${number}: a rider twice`,
    );
    assert.equal(
      starts.filter((s) => s.side === "home").length,
      2,
      `run ${n} heat ${number}: 2 home riders`,
    );
    assert.ok(
      starts.every((s) => s.slot <= 6 && !s.substitute),
      `run ${n} heat ${number}: only slots 1-6`,
    );

    const heat = setNextHeat(setup, played, shuffled(rng));
    assert.ok(heat.nominated, `run ${n} heat ${number}: marked as nominated`);
    assert.equal(
      heat.homePoints + heat.awayPoints,
      6,
      `run ${n} heat ${number}: 6 points in a heat`,
    );
    for (const r of heat.riders) {
      nominatedRides[r.side].set(r.slot, (nominatedRides[r.side].get(r.slot) ?? 0) + 1);
    }
    played.push(heat);
  }

  assert.equal(played.length, 15, `run ${n}: 15 heats`);
  for (const side of ["home", "away"] as const) {
    for (let slot = 1; slot <= 6; slot++) {
      assert.equal(
        nominatedRides[side].get(slot),
        1,
        `run ${n} ${side} slot ${slot}: exactly one nominated heat`,
      );
    }
    assert.equal(
      nominatedRides[side].get(7) ?? 0,
      0,
      `run ${n} ${side}: reserve in a nominated heat`,
    );
  }
}

console.log("check-match-format-nation: part 2 (nominated heats) OK");

// ---------- Part 3: substitutions ----------

const rules = format.substitutions;
assert.ok(rules, "nation-league has substitution rules");
assert.deepEqual(
  rules,
  {
    reserveSlot: 7,
    reserveMaxHeats: 5,
    juniorSlots: [],
    tactical: { trailingBy: 6, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
  "substitution rules",
);
assert.deepEqual(
  CLASSIC_15.substitutions,
  {
    reserveSlot: 8,
    reserveMaxHeats: 5,
    juniorSlots: [6, 7, 8],
    tactical: { trailingBy: 6, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
  "club league substitution rules",
);

const awaySquad = squadOf("A");
const H = (n: number) => homeSquad[n - 1]!;
const A = (n: number) => awaySquad[n - 1]!;

const check = (
  setup: MatchSetup,
  played: PlayedHeat[],
  heat: number,
  gate: number,
  rider: EngineRider,
  kind: Substitution["kind"],
  withFormat: MatchFormat = format,
): SubstitutionCheck =>
  validateSubstitution(withFormat, setup, played, heat, gate, { rider, kind });

const reject = (result: SubstitutionCheck, error: string, label: string) =>
  assert.deepEqual(result, { ok: false, error }, label);
const DEFICIT = "Tactical substitution needs a 6-point deficit";

type Margin = "5:1" | "4:2" | "3:3";
/** Rides the next heat by hand: `winner` takes the heat with the given margin (the riders of a side in gate order). */
function nextHeat(
  setup: MatchSetup,
  played: PlayedHeat[],
  winner: Side,
  margin: Margin,
): PlayedHeat {
  const starts = heatStarts(setup, played, played.length + 1);
  const [win, lose] =
    margin === "5:1"
      ? [
          [1, 2],
          [3, 4],
        ]
      : margin === "4:2"
        ? [
            [1, 3],
            [2, 4],
          ]
        : [
            [1, 4],
            [2, 3],
          ];
  let w = 0;
  let l = 0;
  return setNextHeat(
    setup,
    played,
    starts.map((s) => (s.side === winner ? win![w++]! : lose![l++]!)),
  );
}

// The club league enforces the tactical deficit.
assert.deepEqual(
  validateSubstitution(CLASSIC_15, setupOf(), [], 1, 1, { rider: H(7), kind: "tactic" }),
  { ok: false, error: DEFICIT },
  "classic-15 tactical deficit",
);

// Basic rules at the start of a match (heat 1 = H1, A1, H2, A2 on tracks A-D).
{
  const setup = setupOf();
  assert.deepEqual(check(setup, [], 1, 1, H(7), "normal"), { ok: true }, "reserve for H1");
  assert.deepEqual(
    check(setup, [], 15, 4, A(7), "normal"),
    { ok: true },
    "reserve in a nominated heat",
  );
  reject(check(setup, [], 1, 0, H(7), "normal"), "Gate must be 1-4", "gate 0");
  reject(check(setup, [], 1, 5, H(7), "normal"), "Gate must be 1-4", "gate 5");
  reject(check(setup, [], 16, 1, H(7), "normal"), "Heat must be 1-15", "heat 16");
  reject(
    check(setup, [], 1, 1, H(6), "normal"),
    "Only the reserve can be a normal substitute",
    "normal: not the reserve",
  );
  reject(
    check(setup, [], 1, 1, A(7), "normal"),
    "Only the reserve can be a normal substitute",
    "normal: reserve of the other side",
  );
  reject(
    check(setup, [], 1, 1, H(7), "tactic"),
    "Tactical substitute must be one of riders 1-6",
    "tactic: reserve",
  );
  reject(
    check(setup, [], 1, 1, H(1), "tactic"),
    "A rider cannot replace himself",
    "replace himself",
  );
  reject(
    check(setup, [], 1, 1, H(2), "tactic"),
    "Rider already rides in this heat",
    "H2 already rides heat 1",
  );
  reject(check(setup, [], 1, 1, H(3), "tactic"), DEFICIT, "tactic at 0:0");
}

// Reserve: at most 5 heats.
{
  const reserveIn = (heats: number[]) =>
    setupOf(
      Object.fromEntries(heats.map((h) => [h, { 1: { rider: H(7), kind: "normal" as const } }])),
    );
  assert.deepEqual(
    check(reserveIn([2, 3, 4, 5]), [], 6, 1, H(7), "normal"),
    { ok: true },
    "5th heat of the reserve",
  );
  reject(
    check(reserveIn([2, 3, 4, 5, 6]), [], 7, 1, H(7), "normal"),
    "Reserve can ride at most 5 heats",
    "6th heat of the reserve",
  );
  // Replacing the reserve on a gate he already has does not add a heat.
  assert.deepEqual(
    check(reserveIn([2, 3, 4, 5, 6]), [], 6, 1, H(7), "normal"),
    { ok: true },
    "same gate again",
  );
}

// Tactical substitution: deficit, once per rider, limits of heats. Heat 3 plans H1 (tactic) for H5.
{
  const setup = setupOf({ 3: { 2: { rider: H(1), kind: "tactic" } } });
  const played: PlayedHeat[] = [];

  played.push(nextHeat(setup, played, "away", "5:1"));
  let score = matchScore(played);
  assert.equal(score.away - score.home, 4, "deficit 4");
  reject(check(setup, played, 2, 1, H(1), "tactic"), DEFICIT, "deficit 4 is not enough");

  played.push(nextHeat(setup, played, "away", "4:2"));
  score = matchScore(played);
  assert.equal(score.away - score.home, 6, "deficit 6");
  // H1 would ride 4 regular + 1 tactical + 1 nominated heat = 6: allowed.
  assert.deepEqual(
    check(setup, played, 3, 2, H(1), "tactic"),
    { ok: true },
    "deficit 6, a tactical rider with 6 heats",
  );
  reject(
    check(setup, played, 3, 1, A(1), "tactic"),
    DEFICIT,
    "the leading team has no tactical substitution",
  );
  reject(
    check(setup, played, 4, 4, H(3), "tactic"),
    "Tactical substitution can be set only for the next heat",
    "not the next heat",
  );
  reject(
    check(setup, played, 2, 1, H(7), "normal"),
    "Heat has already been ridden",
    "heat already ridden",
  );
  reject(
    check(setup, played, 3, 2, H(6), "tactic"),
    "Rider already rides in this heat",
    "H6 rides heat 3 on gate 4",
  );

  played.push(nextHeat(setup, played, "away", "5:1")); // heat 3 with H1 for H5
  const h1 = played[2]!.riders.find((r) => r.riderId === "H1")!;
  assert.equal(h1.substitution, "tactic", "H1 rode heat 3 as a tactical substitute");
  assert.equal(h1.slot, 5, "H1 took the place of slot 5");
  assert.equal(h1.points, 1, "H1 finished 3rd");
  played.push(nextHeat(setup, played, "home", "5:1")); // heat 4
  score = matchScore(played);
  assert.equal(score.away - score.home, 6, "deficit 6 again");

  // Heat 5: H1 again (replaces H3 on gate 3, H1 does not ride heat 5).
  reject(
    check(setup, played, 5, 3, H(1), "tactic"),
    "Rider was already tactical once",
    "second tactical ride of H1",
  );
  const loose: MatchFormat = {
    ...format,
    substitutions: { ...rules, tactical: { ...rules.tactical, oncePerRider: false } },
  };
  reject(
    check(setup, played, 5, 3, H(1), "tactic", loose),
    "Rider can ride at most 6 heats",
    "H1 would ride 4 + 2 tactical + 1 nominated = 7 heats",
  );
  assert.deepEqual(
    check(setup, played, 5, 3, H(2), "tactic"),
    { ok: true },
    "another rider can be tactical",
  );

  // The multiplier: only the tactical substitute's own points, the team's score stays 1x.
  const double: MatchFormat = {
    ...format,
    substitutions: { ...rules, tacticalPointsMultiplier: 2 },
  };
  const single = riderPoints(format, played);
  const doubled = riderPoints(double, played);
  assert.equal(doubled.get("H1"), single.get("H1")! + 1, "H1: the 1 point of heat 3 counts twice");
  for (const [id, points] of single) {
    if (id !== "H1") assert.equal(doubled.get(id), points, `${id}: points unchanged`);
  }
  const homeSum = (m: Map<string, number>) =>
    [...m].filter(([id]) => id.startsWith("H")).reduce((s, [, p]) => s + p, 0);
  assert.equal(homeSum(single), matchScore(played).home, "multiplier 1: rider points = team score");
  assert.equal(
    homeSum(doubled),
    matchScore(played).home + 1,
    "multiplier 2: team score does not change",
  );
}

// Property test: substitutions accepted by the validator never break the limits (150 random matches).
{
  const accepted = { reserve: 0, tactic: 0 };
  for (let n = 0; n < 150; n++) {
    const rng = createRng(`nation-subs:${n}`);
    const subs: Record<number, Record<number, Substitution>> = {};
    const setup: MatchSetup = { ...setupOf(), substitutions: subs };
    const played: PlayedHeat[] = [];
    const awayBias = n % 2 ? 0.25 : 0.75; // lopsided heats, so that deficits of 6+ happen
    const margins: Margin[] = ["5:1", "4:2", "3:3"];

    for (let heat = 1; heat <= 15; heat++) {
      const attempts = Math.floor(rng() * 3);
      for (let a = 0; a < attempts; a++) {
        const gate = 1 + Math.floor(rng() * 4);
        const side = heatStarts(setup, played, heat)[gate - 1]!.side;
        const squad = side === "home" ? setup.home : setup.away;
        const kind: Substitution["kind"] = rng() < 0.5 ? "normal" : "tactic";
        const rider = kind === "normal" && rng() < 0.7 ? squad[6]! : squad[Math.floor(rng() * 7)]!;
        if (validateSubstitution(format, setup, played, heat, gate, { rider, kind }).ok) {
          subs[heat] = { ...(subs[heat] ?? {}), [gate]: { rider, kind } };
          accepted[kind === "normal" ? "reserve" : "tactic"]++;
        }
      }
      played.push(
        nextHeat(
          setup,
          played,
          rng() < awayBias ? "away" : "home",
          margins[Math.floor(rng() * 3)]!,
        ),
      );
    }

    const rides = new Map<string, number>();
    const tacticalRides = new Map<string, number>();
    played.forEach((heat, i) => {
      assert.equal(
        new Set(heat.riders.map((r) => r.riderId)).size,
        4,
        `run ${n} heat ${i + 1}: a rider twice`,
      );
      const before = matchScore(played.slice(0, i));
      for (const r of heat.riders) {
        rides.set(r.riderId, (rides.get(r.riderId) ?? 0) + 1);
        if (r.substitution !== "tactic") continue;
        tacticalRides.set(r.riderId, (tacticalRides.get(r.riderId) ?? 0) + 1);
        const deficit = r.side === "home" ? before.away - before.home : before.home - before.away;
        assert.ok(
          deficit >= 6,
          `run ${n} heat ${i + 1}: tactical substitution at a deficit of ${deficit}`,
        );
        assert.ok(!/7$/.test(r.riderId), `run ${n}: the reserve as a tactical substitute`);
      }
    });
    for (const [id, count] of rides) {
      const limit = /7$/.test(id) ? 5 : tacticalRides.has(id) ? 6 : 5;
      assert.ok(count <= limit, `run ${n}: ${id} rode ${count} heats (limit ${limit})`);
    }
    for (const [id, count] of tacticalRides)
      assert.equal(count, 1, `run ${n}: ${id} tactical ${count} times`);
  }
  assert.ok(
    accepted.reserve > 0 && accepted.tactic > 0,
    `the property test did not exercise both kinds: ${JSON.stringify(accepted)}`,
  );
}

console.log("check-match-format-nation: part 3 (substitutions) OK");

// ---------- Part 4: competitions, squads, a full match ----------

const TAGS = ["nation-league", "nation-junior"] as const;
const fixtureOf = (tag: string) => SEASON_FIXTURES.find((f) => f.competitionId === tag)!;

// The data points the competitions at their formats; everything else rides classic-15.
assert.equal(formatOfCompetition("nation-league").id, "nation-league");
assert.equal(formatOfCompetition("nation-junior").id, "nation-league");
assert.equal(formatOfCompetition("east-gold").id, "classic-15");
assert.equal(formatOfCompetition(CUP_DEFINITION.id).id, "classic-15");
assert.equal(formatOfCompetition("nation-games").id, "nation-league");
assert.deepEqual(squadRulesOf("nation-league"), { size: 7, juniors: "none" });
assert.deepEqual(squadRulesOf("nation-junior"), { size: 7, juniors: "only" });
assert.deepEqual(squadRulesOf("east-gold"), { size: 8, juniors: "slots" });

// Capabilities: League, Junior and Games are open, clubs and cup too.
for (const tag of TAGS) {
  assert.deepEqual(matchCapabilities(fixtureOf(tag).id), { simulate: true, editLineup: true }, tag);
}
assert.deepEqual(matchCapabilities("nation-games-group-01-1"), {
  simulate: true,
  editLineup: true,
});
assert.deepEqual(matchCapabilities("cup-r1-g1-p1-l1"), { simulate: true, editLineup: true });

// Squads: 7 riders from the nation, juniors only in Nation Junior.
for (const tag of TAGS) {
  const fixture = fixtureOf(tag);
  const stored = newStoredMatch(fixture.id, 0);
  for (const [side, code] of [
    ["home", fixture.homeId],
    ["away", fixture.awayId],
  ] as const) {
    const squad = stored.squads[side];
    assert.equal(squad.length, 7, `${tag} ${side}: squad size`);
    assert.equal(new Set(squad).size, 7, `${tag} ${side}: duplicate rider`);
    for (const id of squad) {
      assert.equal(
        RIDER_BY_ID.get(id)!.nation,
        code,
        `${tag} ${side}: rider ${id} is not from ${code}`,
      );
      if (tag === "nation-junior") {
        assert.ok(
          RIDER_BY_ID.get(id)!.age <= JUNIOR_MAX_AGE,
          `${tag} ${side}: a senior in Nation Junior`,
        );
      }
    }
  }
  assert.equal(
    setupOfStored(stored).format?.id,
    "nation-league",
    `${tag}: setupOf carries the format`,
  );
}

// The club league still rides classic-15 with 8 riders and 15 heats (hashes: check-match-format-league.ts).
{
  const clubFixture = SEASON_FIXTURES.find((f) => f.competitionId === "east-gold")!;
  const club = newStoredMatch(clubFixture.id, 0);
  assert.equal(club.squads.home.length, 8);
  assert.equal(setupOfStored(club).format?.id, "classic-15");
  assert.equal(finishMatch(setupOfStored(club)).length, 15);
}

// A full match for 10 seeds, in League and in Junior.
for (let attempt = 1; attempt <= 10; attempt++) {
  for (const tag of TAGS) {
    const fixture = fixtureOf(tag);
    const stored = newStoredMatch(fixture.id, attempt);
    const setup = setupOfStored(stored);
    const heats = finishMatch(setup);

    assert.equal(heats.length, 15, `${tag} #${attempt}: 15 heats`);
    assert.deepEqual(
      finishMatch(setupOfStored(newStoredMatch(fixture.id, attempt))),
      heats,
      `${tag} #${attempt}: same seed, same match`,
    );

    heats.forEach((heat, i) => {
      assert.equal(heat.number, i + 1);
      assert.equal(heat.nominated, i >= 12, `${tag} #${attempt} heat ${i + 1}: nominated flag`);
      assert.equal(
        heat.homePoints + heat.awayPoints,
        6,
        `${tag} #${attempt} heat ${i + 1}: 3+2+1+0`,
      );
    });
    const score = matchScore(heats);
    assert.equal(
      score.home + score.away,
      90,
      `${tag} #${attempt}: match score = sum of the heat points`,
    );

    // Nominated heats come from the ranking after heat 12, on the tracks of the format.
    for (const number of [13, 14, 15]) {
      assert.deepEqual(
        heatStarts(setup, heats.slice(0, number - 1), number).map((s) => [s.side, s.slot]),
        expectedStarts(number, heats.slice(0, 12), setup),
        `${tag} #${attempt} heat ${number}: pairs and tracks`,
      );
    }

    // No substitutions: every rider 1-6 rides 4 regular heats + 1 nominated, the reserve none.
    const rides = new Map<string, number>();
    for (const heat of heats)
      for (const r of heat.riders) rides.set(r.riderId, (rides.get(r.riderId) ?? 0) + 1);
    for (const side of ["home", "away"] as const) {
      const squad = stored.squads[side];
      squad
        .slice(0, 6)
        .forEach((id) => assert.equal(rides.get(id), 5, `${tag} #${attempt}: ${id} rides 5 heats`));
      assert.equal(rides.get(squad[6]!) ?? 0, 0, `${tag} #${attempt}: the reserve does not ride`);
    }
  }
}

// Statistics are counted per competition tag: League, Junior and the club league never mix.
{
  const played = (tag: string) => {
    const stored = newStoredMatch(fixtureOf(tag).id, 1);
    stored.heats = finishMatch(setupOfStored(stored));
    return stored;
  };
  const league = played("nation-league");
  const junior = played("nation-junior");
  const matches = { [league.fixtureId]: league, [junior.fixtureId]: junior };
  const byTag = (tag: string) => (fixture: Fixture) => fixture.competitionId === tag;
  const total = (stats: ReturnType<typeof computeRiderStats>) =>
    [...stats.values()].reduce((sum, r) => sum + r.points, 0);

  assert.equal(
    total(computeRiderStats(matches, byTag("nation-league"))),
    90,
    "League stats: only League points",
  );
  assert.equal(
    total(computeRiderStats(matches, byTag("nation-junior"))),
    90,
    "Junior stats: only Junior points",
  );
  assert.equal(computeRiderStats(matches).size, 0, "club stats ignore the Nations");
}

// Substitutions of a draft: validated by the format of the match.
{
  const league = newStoredMatch(fixtureOf("nation-league").id, 20);
  const reserve = league.squads.home[6]!;
  applySubstitutions(league, { 3: { 2: { riderId: reserve, kind: "normal" } } });
  assert.deepEqual(league.substitutions, { 3: { 2: { riderId: reserve, kind: "normal" } } });
  assert.throws(
    () =>
      applySubstitutions(league, { 4: { 1: { riderId: league.squads.home[5]!, kind: "normal" } } }),
    /Only the reserve can be a normal substitute/,
  );
  assert.throws(
    () => applySubstitutions(league, { 2: { 1: { riderId: reserve, kind: "tactic" } } }),
    /Tactical substitute must be one of riders 1-6/,
  );
  assert.throws(
    () =>
      applySubstitutions(league, { 1: { 1: { riderId: league.squads.home[2]!, kind: "tactic" } } }),
    /Tactical substitution needs a 6-point deficit/,
  );

  // A heat that was ridden is not changed by a draft that is sent again.
  const done = newStoredMatch(fixtureOf("nation-league").id, 21);
  done.heats = finishMatch(setupOfStored(done));
  applySubstitutions(done, { 1: { 1: { riderId: done.squads.home[6]!, kind: "normal" } } });
  assert.equal(done.substitutions?.[1], undefined, "heat 1 was ridden: the draft is skipped");

  // The club league validates tactical changes and only allows the next heat.
  const club = newStoredMatch(SEASON_FIXTURES.find((f) => f.competitionId === "east-gold")!.id, 0);
  assert.throws(
    () => applySubstitutions(club, { 5: { 1: { riderId: club.squads.home[7]!, kind: "tactic" } } }),
    /Tactical substitution can be set only for the next heat/,
  );
}

console.log("check-match-format-nation: part 4 (competitions, squads, full match) OK");
