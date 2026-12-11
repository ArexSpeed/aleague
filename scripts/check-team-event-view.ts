import assert from "node:assert/strict";

import { NATION_EVENT_DEFINITIONS, NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { teamEventTag } from "../sports/speedway/api/team-event";
import { resolveSlots, type ResolveInput } from "../sports/speedway/sim/team-event/resolve";

/** Fixtures data of Nation Fours and Pairs before any match is ridden (sim/team-event/resolve.ts). Pure: no database. */

assert.equal(teamEventTag("fours", "senior"), "nation-fours");
assert.equal(teamEventTag("fours", "junior"), "nation-junior-fours");
assert.equal(teamEventTag("pairs", "senior"), "nation-pairs");
assert.equal(teamEventTag("pairs", "junior"), "nation-junior-pairs");

const inputOf = (tag: string): ResolveInput => ({
  definition: NATION_EVENT_DEFINITIONS.find((def) => def.id === tag)!,
  fixtures: NATION_EVENT_FIXTURES.filter((f) => f.competitionId === tag),
  leagueOrder: null,
  stored: new Map(),
});

for (const category of ["senior", "junior"] as const) {
  const fours = inputOf(teamEventTag("fours", category));
  assert.deepEqual(
    fours.fixtures.map((f) => f.stage),
    ["semi-1", "semi-2", "final"],
  );
  const slots = fours.fixtures.map((f) => resolveSlots(fours, f));
  assert.ok(slots.every((s) => s.length === 4));
  const nations = slots.flatMap((s) => s.flatMap((x) => (x.nation ? [x.nation] : [])));
  assert.equal(new Set(nations).size, 8, "every nation starts in one semifinal");
  assert.deepEqual(
    slots[2]!.map((s) => s.caption),
    ["1st of Semifinal 1", "2nd of Semifinal 1", "1st of Semifinal 2", "2nd of Semifinal 2"],
  );
  assert.ok(slots[2]!.every((s) => s.nation === null));
  assert.equal(fours.fixtures[0]!.host, "ARK");

  const pairs = inputOf(teamEventTag("pairs", category));
  assert.equal(pairs.fixtures.length, 1);
  assert.ok(resolveSlots(pairs, pairs.fixtures[0]!).every((s) => s.nation));
}
console.log("OK: team event view data");
