import { NATION_EVENT_FIXTURES } from "@/sports/speedway/data/season";
import { nationSquadsOf } from "@/sports/speedway/sim/national-squad-store";
import { simLuck } from "@/sports/speedway/sim/sim-config";
import {
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "@/sports/speedway/sim/team-event/setup";
import { getStoredTeamEvent } from "@/sports/speedway/sim/team-event/store";
import { buildEventMatchView, type EventMatchView } from "@/sports/speedway/sim/team-event/view";

export type {
  EventCandidateView,
  EventGateChangeView,
  EventHeatView,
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
 * Null when the id is not a match of Nation Fours or Pairs.
 */
export async function getEventMatch(matchId: string): Promise<EventMatchView | null> {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(matchId);
  if (!fixture) return null;

  const { attempt, stored } = await getStoredTeamEvent(matchId);
  if (stored) return buildEventMatchView(fixture, stored, NATION_EVENT_FIXTURES);

  const nations = knownNations(fixture);
  if (!nations) return buildEventMatchView(fixture, null, NATION_EVENT_FIXTURES);

  const preview = newStoredTeamEvent({
    fixture,
    attempt,
    luck: simLuck(),
    nations,
    nationSquads: await nationSquadsOf(fixture.competitionId, nations),
  });
  return buildEventMatchView(fixture, preview, NATION_EVENT_FIXTURES);
}
