import { NATION_EVENT_FIXTURES } from "@/sports/speedway/data/season";
import { parseRegioFixtureId } from "@/sports/speedway/sim/regio/fixtures";
import { nationSquadsOf } from "@/sports/speedway/sim/national-squad-store";
import { simLuck } from "@/sports/speedway/sim/sim-config";
import { loadResolveInput } from "@/sports/speedway/sim/team-event/context";
import { lockedReason, resolveNations } from "@/sports/speedway/sim/team-event/resolve";
import type { StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { newStoredTeamEvent, TEAM_EVENT_FIXTURE_BY_ID } from "@/sports/speedway/sim/team-event/setup";
import { getStoredTeamEvent } from "@/sports/speedway/sim/team-event/store";
import { buildEventMatchView, type EventMatchView } from "@/sports/speedway/sim/team-event/view";
import { getRegioMatch } from "./regio-match";
import { parseTournamentFixtureId } from "@/sports/speedway/sim/tournament/ids";
import { getTournamentMatch } from "./tournament-match";

export type {
  EventHeatView,
  EventCandidateView,
  EventGateChangeView,
  EventMatchView,
  EventRiderView,
  EventSquadRiderView,
  EventSquadView,
  EventStandingView,
  EventStartView,
  EventSubstituteView,
  EventTeamView,
} from "@/sports/speedway/sim/team-event/view";

/**
 * One multi-nation match for its page (/speedway/matches/nation-pairs-final). A match that has not
 * started is shown as it would start now: the draw and the squads are already known, nothing is saved.
 * Null when the id is not a match of Nation Fours, Nation Pairs or club Regio.
 */
export async function getEventMatch(matchId: string): Promise<EventMatchView | null> {
  if (parseRegioFixtureId(matchId)) return getRegioMatch(matchId);
  if (parseTournamentFixtureId(matchId)) return getTournamentMatch(matchId);

  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(matchId);
  if (!fixture) return null;

  const [{ attempt, stored }, input] = await Promise.all([
    getStoredTeamEvent(matchId),
    loadResolveInput(fixture.competitionId),
  ]);
  const locked = lockedReason(input, fixture);
  const show = (event: StoredTeamEvent | null): EventMatchView => ({
    ...buildEventMatchView(fixture, event, NATION_EVENT_FIXTURES),
    locked,
  });

  if (stored) return show(stored);

  // Nations from the seeding or from the finished earlier matches (the final waits for both semifinals).
  const nations = resolveNations(input, fixture);
  if (!nations) return show(null);

  return show(
    newStoredTeamEvent({
      fixture,
      attempt,
      luck: simLuck(),
      nations,
      nationSquads: await nationSquadsOf(fixture.competitionId, nations),
    }),
  );
}
