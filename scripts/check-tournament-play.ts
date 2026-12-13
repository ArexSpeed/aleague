import assert from "node:assert";

import { TOURNAMENT_BY_ID } from "../sports/speedway/data/season";
import { finishEvent } from "../sports/speedway/engine/v1/event";
import { getDeterministicDefaultClubOrder } from "../sports/speedway/sim/club-ranking";
import { eventSetupOf } from "../sports/speedway/sim/team-event/setup";
import { parseTournamentFixtureId } from "../sports/speedway/sim/tournament/ids";
import { tournamentRanking } from "../sports/speedway/sim/tournament/ranking";
import { resolveTournamentRounds } from "../sports/speedway/sim/tournament/rounds";
import {
  newStoredTournamentMatch,
  tournamentEventFixture,
  tournamentHost,
} from "../sports/speedway/sim/tournament/setup";
import type { StoredTeamEvent } from "../sports/speedway/types/team-event";

const def = TOURNAMENT_BY_ID.get("tournaments-fours")!;
const ranking = getDeterministicDefaultClubOrder();
const events = new Map<string, StoredTeamEvent>();

for (let i = 0; i < def.rounds.length; i++) {
  const round = resolveTournamentRounds(def, ranking, events)[i]!;
  for (const group of round.groups) {
    assert.ok(group.clubIds, `${group.fixtureId} has no clubs`);
    assert.ok(parseTournamentFixtureId(group.fixtureId));
    const stored = newStoredTournamentMatch({
      fixtureId: group.fixtureId,
      matchFormat: def.matchFormat!,
      attempt: 0,
      luck: 1,
      clubIds: group.clubIds,
    });
    const host = tournamentHost(stored.nations, ranking);
    stored.heats = finishEvent(
      eventSetupOf(stored, tournamentEventFixture(def, group.fixtureId, host)),
      [],
    );
    events.set(group.fixtureId, stored);
  }
}

const rounds = resolveTournamentRounds(def, ranking, events);
assert.equal(events.size, 25);
assert.deepEqual(
  rounds.map((round) => round.advancing?.length),
  [32, 16, 4, 0],
);
assert.equal(rounds[0]!.wildcards.length, 8);
assert.equal(new Set(rounds[0]!.advancing).size, 32);
assert.equal(tournamentRanking(def, {}, events).temporary, true);

console.log("Winner:", rounds.at(-1)!.groups[0]!.standings![0]!.clubId);
console.log("check-tournament-play OK: 25 matches");
