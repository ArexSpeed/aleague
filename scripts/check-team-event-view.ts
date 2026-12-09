import assert from "node:assert/strict";

import { getTeamEvent, teamEventTag } from "../sports/speedway/api/team-event";

/** Table and Fixtures data of Nation Fours and Pairs (api/team-event.ts). Pure: no stored matches. */

assert.equal(teamEventTag("fours", "senior"), "nation-fours");
assert.equal(teamEventTag("fours", "junior"), "nation-junior-fours");
assert.equal(teamEventTag("pairs", "senior"), "nation-pairs");
assert.equal(teamEventTag("pairs", "junior"), "nation-junior-pairs");

for (const category of ["senior", "junior"] as const) {
  const fours = getTeamEvent(teamEventTag("fours", category));
  assert.deepEqual(
    fours.matches.map((m) => m.stage),
    ["semi-1", "semi-2", "final"],
  );
  assert.ok(fours.matches.every((m) => m.slots.length === 4));
  const nations = fours.matches.flatMap((m) => m.slots.flatMap((s) => (s.code ? [s.code] : [])));
  assert.equal(new Set(nations).size, 8, "every nation starts in one semifinal");
  assert.deepEqual(
    fours.matches[2]!.slots.map((s) => s.caption),
    ["1st of Semifinal 1", "2nd of Semifinal 1", "1st of Semifinal 2", "2nd of Semifinal 2"],
  );
  assert.equal(fours.host?.code, "ARK");

  const pairs = getTeamEvent(teamEventTag("pairs", category));
  assert.equal(pairs.matches.length, 1);
  assert.equal(pairs.matches[0]!.slots.length, 8);
  assert.ok(pairs.matches[0]!.slots.every((s) => s.code && s.color));
}
console.log("OK: team event view data");
