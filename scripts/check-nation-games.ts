/** Nation Games: group tables and knockout pairs from simulated matches. Pure: no database. */
import assert from "node:assert/strict";

import { NATION_GAMES_FIXTURES } from "@/sports/speedway/data/season";
import { finishMatch, matchScore } from "@/sports/speedway/engine/v1";
import { newStoredMatch, setupOf } from "@/sports/speedway/sim/match-setup";
import { resolveNationGames } from "@/sports/speedway/sim/nation-games";
import type { StoredMatch } from "@/sports/speedway/sim/results-store";

const matches: Record<string, StoredMatch> = {};

function play(matchday: number) {
  const { participants } = resolveNationGames(matches);
  for (const fixture of NATION_GAMES_FIXTURES.filter((f) => f.matchday === matchday)) {
    const nations = participants.get(fixture.id);
    assert.ok(nations, `${fixture.id}: nations unknown`);
    const match = newStoredMatch(fixture.id, 0, nations);
    match.heats = finishMatch(setupOf(match), match.heats);
    matches[fixture.id] = match;
  }
}

// Before the groups end only the 12 group matches have nations.
play(1);
play(2);
assert.equal(resolveNationGames(matches).participants.size, 12);
play(3);

const state = resolveNationGames(matches);
for (const table of Object.values(state.tables)) {
  assert.equal(table.length, 4);
  assert.ok(table.every((row) => row.games === 3));
}
assert.equal(state.participants.size, 14);
assert.deepEqual(state.participants.get("nation-games-semi-1"), {
  homeId: state.tables.A[0]!.code,
  awayId: state.tables.B[1]!.code,
});
assert.deepEqual(state.participants.get("nation-games-semi-2"), {
  homeId: state.tables.B[0]!.code,
  awayId: state.tables.A[1]!.code,
});

play(4);
const done = resolveNationGames(matches);
assert.equal(done.participants.size, 16);
const winner = (id: string) => {
  const match = matches[id]!;
  const score = matchScore(match.heats);
  return score.away > score.home ? match.awayId : match.homeId;
};
assert.deepEqual(done.participants.get("nation-games-final"), {
  homeId: winner("nation-games-semi-1"),
  awayId: winner("nation-games-semi-2"),
});
play(5);

console.log("check-nation-games: OK");
