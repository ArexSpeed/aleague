import { CLUB_BY_REF, REGIO_DEFINITION, REGIO_FIXTURES, REGIO_GROUPS } from "../data/season";
import { classifyEvent, getEventFormat } from "../engine/v1/event";
import { regioFixtureId } from "../sim/regio/fixtures";
import { loadRegioEvents, loadRegioResults } from "../sim/regio/load";
import { newStoredRegioMatch } from "../sim/regio/setup";
import { regioGroupState, regioParticipants } from "../sim/regio/state";
import { regioViewContext } from "../sim/regio/view";
import { simLuck } from "../sim/sim-config";
import type { NationEventGame, NationEventPanel } from "../sim/team-event/stats";
import { getStoredTeamEvent } from "../sim/team-event/store";
import { buildMatchView, type EventMatchView } from "../sim/team-event/view";

/**
 * One Regio match for its page (/speedway/matches/tournaments-regio-3-r5). A match that has not started
 * is shown as it would start now, nothing is saved.
 */
export async function getRegioMatch(matchId: string): Promise<EventMatchView | null> {
  const fixture = REGIO_FIXTURES.find((item) => item.id === matchId);
  if (!fixture) return null;

  // The results wait for the request, so they go first.
  const results = await loadRegioResults();
  const { attempt, stored } = await getStoredTeamEvent(matchId);
  const clubIds = stored?.nations ?? regioParticipants(fixture, results);

  const isFinal = fixture.round === REGIO_DEFINITION.final.id;
  const final = isFinal
    ? null
    : (await getStoredTeamEvent(regioFixtureId(fixture.group, REGIO_DEFINITION.final.id))).stored;

  const event =
    stored ?? (clubIds ? newStoredRegioMatch({ fixture, attempt, luck: simLuck(), clubIds }) : null);

  return {
    ...buildMatchView(regioViewContext(fixture, clubIds), event),
    locked: final && final.heats.length > 0 ? "the group final has started" : null,
  };
}

/** Stats and games of one club in Regio, in the shape the aside of a tournament uses. */
export async function getRegioClubPanel(clubRef: string): Promise<NationEventPanel> {
  const clubId = CLUB_BY_REF.get(clubRef)?.id ?? clubRef;
  const [events, results] = await Promise.all([loadRegioEvents(), loadRegioResults()]);
  const format = getEventFormat(REGIO_DEFINITION.matchFormat);
  const stats: NationEventPanel["stats"] = {
    place: "–",
    events: 0,
    points: 0,
    heats: 0,
    places: [0, 0, 0],
  };
  const games: NationEventGame[] = [];

  for (const fixture of REGIO_FIXTURES) {
    const stored = events.get(fixture.id);
    const clubIds = stored?.nations ?? regioParticipants(fixture, results);
    const team = clubIds?.indexOf(clubId) ?? -1;
    if (team < 0) continue;

    const heatsPlayed = stored?.heats.length ?? 0;
    const row = heatsPlayed
      ? classifyEvent(format, stored!.heats).find((item) => item.team === team)!
      : null;
    if (row) {
      stats.events++;
      stats.points += row.points;
      stats.heats += row.rides;
      for (let i = 0; i < 3; i++) stats.places[i]! += row.places[i]!;
    }
    games.push({
      id: fixture.id,
      label: fixture.round === REGIO_DEFINITION.final.id ? "Final" : fixture.round.toUpperCase(),
      status:
        heatsPlayed >= format.heats.length
          ? "finished"
          : heatsPlayed > 0
            ? "in-progress"
            : "not-started",
      heatsPlayed,
      heatsTotal: format.heats.length,
      place: row?.position ?? null,
      points: row?.points ?? null,
    });
  }

  const group = REGIO_GROUPS.find((item) => item.clubIds.includes(clubId));
  if (group) {
    const { table, played } = regioGroupState(group, results);
    if (played > 0) stats.place = String(table.find((row) => row.clubId === clubId)!.place);
  }
  return { stats, games };
}
