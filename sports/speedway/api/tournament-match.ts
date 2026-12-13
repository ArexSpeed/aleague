import { parseTournamentFixtureId } from "../sim/tournament/ids";
import { loadTournament } from "../sim/tournament/load";
import { newStoredTournamentMatch } from "../sim/tournament/setup";
import { tournamentViewContext } from "../sim/tournament/view";
import { simLuck } from "../sim/sim-config";
import { getStoredTeamEvent } from "../sim/team-event/store";
import { buildMatchView, type EventMatchView } from "../sim/team-event/view";

/**
 * One club tournament match for its page (/speedway/matches/tournaments-fours-r1-3). A match that has not
 * started is shown as it would start now, nothing is saved.
 */
export async function getTournamentMatch(matchId: string): Promise<EventMatchView | null> {
  const parsed = parseTournamentFixtureId(matchId);
  const state = parsed ? await loadTournament(parsed.competition) : null;
  if (!parsed || !state) return null;

  const roundIndex = state.rounds.findIndex((round) => round.def.id === parsed.round);
  const group = state.rounds[roundIndex]?.groups.find((item) => item.fixtureId === matchId);
  if (!group) return null;

  let event = group.stored;
  if (!event && group.clubIds) {
    const { attempt } = await getStoredTeamEvent(matchId);
    event = newStoredTournamentMatch({
      fixtureId: matchId,
      matchFormat: state.matchFormat,
      attempt,
      luck: simLuck(),
      clubIds: group.clubIds,
    });
  }

  const nextStarted = state.rounds
    .slice(roundIndex + 1)
    .some((round) => round.groups.some((item) => item.stored && item.stored.heats.length > 0));

  return {
    ...buildMatchView(tournamentViewContext(state.def, roundIndex, group, state.ranking), event),
    locked: nextStarted ? "the next round has started" : null,
  };
}
