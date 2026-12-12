import assert from "node:assert/strict";

import {
  MATCH_FIXTURES,
  NATION_EVENT_DEFINITIONS,
  NATION_EVENT_FIXTURES,
  NATIONS,
} from "../sports/speedway/data/season";
import { matchCapabilities } from "../sports/speedway/sim/match-capabilities";
import { squadKindOf } from "../sports/speedway/sim/national-squad";
import { assertTeamEventDefinitions } from "../sports/speedway/sim/team-event/definition";
import { TEAM_EVENT_TAGS, teamEventTagOf } from "../sports/speedway/sim/team-event/ids";
import type { TeamEventFixture } from "../sports/speedway/types/team-event";

/** Nation Fours and Pairs: definitions, fixtures and the rules that depend on their ids. Pure. */

const CODES = NATIONS.map((nation) => nation.code).sort();
const nationsOf = (fixtures: TeamEventFixture[]) =>
  fixtures.flatMap((f) => f.slots.flatMap((s) => ("nation" in s ? [s.nation] : []))).sort();

assert.equal(NATION_EVENT_FIXTURES.length, 8, "3 + 3 fours and 1 + 1 pairs");
assert.equal(new Set(NATION_EVENT_FIXTURES.map((f) => f.id)).size, 8, "ids are unique");
for (const fixture of NATION_EVENT_FIXTURES) {
  assert.equal(teamEventTagOf(fixture.id), fixture.competitionId, fixture.id);
  assert.ok(!MATCH_FIXTURES.some((f) => f.id === fixture.id), `${fixture.id} clashes`);
  assert.deepEqual(matchCapabilities(fixture.id), { simulate: false, editLineup: false });
}

for (const tag of TEAM_EVENT_TAGS) {
  const def = NATION_EVENT_DEFINITIONS.find((d) => d.id === tag)!;
  const fixtures = NATION_EVENT_FIXTURES.filter((f) => f.competitionId === tag);
  const seed = (n: number) => def.seedOrder[n - 1]!;

  // Every nation starts exactly once.
  assert.deepEqual(nationsOf(fixtures), CODES, `${tag}: nations`);
  assert.equal(squadKindOf(tag), def.juniors === "only" ? "junior" : "open", `${tag}: squad`);

  if (def.matchFormat === "four-team") {
    assert.deepEqual(
      fixtures.map((f) => f.id),
      [`${tag}-semi-1`, `${tag}-semi-2`, `${tag}-final`],
    );
    assert.deepEqual(nationsOf([fixtures[0]!]), [1, 4, 5, 8].map(seed).sort());
    assert.deepEqual(nationsOf([fixtures[1]!]), [2, 3, 6, 7].map(seed).sort());
    assert.deepEqual(fixtures[2]!.slots, [
      { stage: "semi-1", place: 1 },
      { stage: "semi-1", place: 2 },
      { stage: "semi-2", place: 1 },
      { stage: "semi-2", place: 2 },
    ]);
  } else {
    assert.deepEqual(
      fixtures.map((f) => f.id),
      [`${tag}-final`],
    );
  }
}

// Two-sided matches keep their rules.
assert.equal(teamEventTagOf("nation-junior-regular-01-1"), null);
assert.equal(teamEventTagOf("nation-games-final"), null);
assert.deepEqual(matchCapabilities("nation-junior-regular-01-1"), {
  simulate: true,
  editLineup: true,
});
assert.equal(squadKindOf("nation-league"), "open");

// Broken data fails on start.
const broken = structuredClone(NATION_EVENT_DEFINITIONS);
broken[0]!.seedOrder[0] = broken[0]!.seedOrder[1]!;
assert.throws(() => assertTeamEventDefinitions(broken, CODES), /seedOrder/);
assert.throws(
  () => assertTeamEventDefinitions(NATION_EVENT_DEFINITIONS.slice(1), CODES),
  /nation-fours: defined 0 times/,
);

console.table(
  NATION_EVENT_FIXTURES.map((f) => ({
    id: f.id,
    teams: f.slots.map((s) => ("nation" in s ? s.nation : `${s.stage} #${s.place}`)).join(", "),
  })),
);
console.log("OK: nation events");
