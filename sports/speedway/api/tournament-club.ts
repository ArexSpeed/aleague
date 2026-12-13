import { CLUB_BY_REF, RIDERS } from "../data/season";
import { classifyEvent, eventPlaces, getEventFormat } from "../engine/v1/event";
import { loadRegioEvents } from "../sim/regio/load";
import {
  computeStatsOfEvents,
  type NationEventGame,
  type NationEventPanel,
} from "../sim/team-event/stats";
import { loadTournament } from "../sim/tournament/load";
import type { LeagueRiderWithSkills } from "../types/league";
import { getRegioClubPanel } from "./regio-match";
import { getTournamentsTableView, toRiders } from "./tournaments";

/** One club in the tournaments, for the aside: stats, games and riders. */

const KNOCKOUTS = ["fours", "pairs"] as const;
const LABELS: Record<string, string> = { regio: "Regio", fours: "Fours", pairs: "Pairs" };
const ROUND_LABELS: Record<string, string> = { r1: "R1", r2: "R2", sf: "SF", final: "Final" };

const emptyStats = (): NationEventPanel["stats"] => ({
  place: "–",
  events: 0,
  points: 0,
  heats: 0,
  places: [0, 0, 0],
});

/** Fours or Pairs: the matches whose groups the club is in, and its place in the tournament table. */
async function getKnockoutClubPanel(
  clubId: string,
  competition: string,
): Promise<NationEventPanel> {
  const state = await loadTournament(competition);
  const stats = emptyStats();
  const games: NationEventGame[] = [];
  if (!state) return { stats, games };
  const format = getEventFormat(state.matchFormat);

  for (const round of state.rounds) {
    for (const group of round.groups) {
      if (!group.clubIds?.includes(clubId)) continue;

      const stored = group.stored;
      const heatsPlayed = stored?.heats.length ?? 0;
      let place: number | null = null;
      let points: number | null = null;
      if (stored && heatsPlayed > 0) {
        const team = stored.nations.indexOf(clubId);
        const row = classifyEvent(format, stored.heats).find((item) => item.team === team)!;
        place = eventPlaces(format, stored.heats).order.indexOf(team) + 1;
        points = row.points;
        stats.events++;
        stats.points += row.points;
        stats.heats += row.rides;
        for (let i = 0; i < 3; i++) stats.places[i]! += row.places[i]!;
      }
      games.push({
        id: group.fixtureId,
        label: ROUND_LABELS[round.def.id] ?? round.def.label,
        status:
          heatsPlayed >= format.heats.length
            ? "finished"
            : heatsPlayed > 0
              ? "in-progress"
              : "not-started",
        heatsPlayed,
        heatsTotal: format.heats.length,
        place,
        points,
      });
    }
  }

  const table = await getTournamentsTableView(competition);
  const row = table?.rows.find((item) => item.clubId === clubId);
  if (row?.place !== null && row?.place !== undefined) {
    stats.place = row.decided ? String(row.place) : row.rangeLabel;
  }
  return { stats, games };
}

const panelOf = (clubId: string, competition: string) =>
  competition === "regio" ? getRegioClubPanel(clubId) : getKnockoutClubPanel(clubId, competition);

/** Without a competition: the sum of all tournaments, with no common place. */
export async function getTournamentsClubPanel(
  clubRef: string,
  competition?: string,
): Promise<NationEventPanel> {
  const clubId = CLUB_BY_REF.get(clubRef)?.id ?? clubRef;
  if (competition) return panelOf(clubId, competition);

  const all = ["regio", ...KNOCKOUTS];
  const panels = await Promise.all(all.map((item) => panelOf(clubId, item)));
  const stats = emptyStats();
  for (const panel of panels) {
    stats.events += panel.stats.events;
    stats.points += panel.stats.points;
    stats.heats += panel.stats.heats;
    for (let i = 0; i < 3; i++) stats.places[i]! += panel.stats.places[i]!;
  }
  const games = panels.flatMap((panel, i) =>
    panel.games.map((game) => ({ ...game, label: `${LABELS[all[i]!]} ${game.label}` })),
  );
  return { stats, games };
}

/** Squad of the club with its statistics in the chosen tournament; zeros before the first match. */
export async function getTournamentsClubRiders(
  clubRef: string,
  competition?: string,
): Promise<LeagueRiderWithSkills[]> {
  const clubId = CLUB_BY_REF.get(clubRef)?.id ?? clubRef;
  const events = await Promise.all(
    (competition ? [competition] : ["regio", ...KNOCKOUTS]).map(async (item) =>
      item === "regio" ? loadRegioEvents() : (await loadTournament(item))?.events,
    ),
  );
  const stats = computeStatsOfEvents(events.flatMap((records) => [...(records ?? [])]));
  return toRiders(
    RIDERS.filter((rider) => CLUB_BY_REF.get(rider.clubId)?.id === clubId),
    stats,
  );
}
