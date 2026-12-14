/** SuperCup bracket from a test field to the final, every match simulated. Pure: no database. */
import assert from "node:assert/strict";

import { CLUBS, SUPERCUP_DEFINITION as def } from "@/sports/speedway/data/season";
import { finishMatch } from "@/sports/speedway/engine/v1";
import { matchCapabilities } from "@/sports/speedway/sim/match-capabilities";
import { newStoredMatch, setupOf } from "@/sports/speedway/sim/match-setup";
import type { StoredMatch } from "@/sports/speedway/sim/results-store";
import { resolveSuperCupBracket, seedOrder } from "@/sports/speedway/sim/supercup/bracket";
import { parseSuperCupFixtureId } from "@/sports/speedway/sim/supercup/fixtures";
import { parseCupFixtureId } from "@/sports/speedway/sim/cup/fixtures";

assert.deepEqual(seedOrder(16), [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]);
assert.equal(parseCupFixtureId("cup-supercup-r1-1-1"), null, "the Cup ignores SuperCup ids");
assert.ok(parseSuperCupFixtureId("cup-supercup-r1-1-1"));
assert.deepEqual(matchCapabilities("cup-supercup-r1-1-1"), { simulate: true, editLineup: true });

const ranking = CLUBS.map((club) => club.id);
const field = ranking.slice(0, def.size).reverse();

// Two legs: the better seed hosts the return match.
const twoLegs = resolveSuperCupBracket({
  definition: { ...def, legs: 2 },
  field,
  ranking,
  matches: {},
});
assert.equal(twoLegs.participants.size, 16);
assert.equal(twoLegs.participants.get("cup-supercup-r1-1-2")!.homeId, ranking[0]);

// The season's format, played to the end.
const matches: Record<string, StoredMatch> = {};
const resolve = () => resolveSuperCupBracket({ definition: def, field, ranking, matches });
assert.equal(resolve().participants.size, 8 * def.legs);

for (const [index, round] of def.rounds.entries()) {
  for (const pair of resolve().rounds[index]!.pairs) {
    for (const id of pair.fixtureIds) {
      const clubs = resolve().participants.get(id);
      assert.ok(clubs, `${round.id}: ${id} has no clubs`);
      const match = newStoredMatch(id, 0, clubs);
      match.heats = finishMatch(setupOf(match), match.heats);
      matches[id] = match;
    }
  }
}
assert.ok(resolve().rounds.at(-1)!.pairs[0]!.result?.winner, "the final has a winner");

assert.equal(
  resolveSuperCupBracket({ definition: def, field: null, ranking, matches: {} }).participants.size,
  0,
);

console.log("check-supercup-bracket: OK");
