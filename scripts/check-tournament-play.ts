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

const ranking = getDeterministicDefaultClubOrder();
const EXPECTED = {
  fours: { matches: 25, advancing: [32, 16, 4, 0] },
  pairs: { matches: 15, advancing: [24, 12, 6, 0] },
};

for (const [competition, expected] of Object.entries(EXPECTED)) {
  const def = TOURNAMENT_BY_ID.get(`tournaments-${competition}`)!;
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
  assert.equal(events.size, expected.matches);
  assert.deepEqual(
    rounds.map((round) => round.advancing?.length),
    expected.advancing,
  );
  assert.equal(new Set(rounds[0]!.advancing).size, expected.advancing[0]);
  assert.equal(tournamentRanking(def, {}, events).temporary, true);

  console.log(`${competition} winner:`, rounds.at(-1)!.groups[0]!.standings![0]!.clubId);
}

console.log("check-tournament-play OK: 25 + 15 matches");
