import { loadCompetitionsHistory } from "@/sports/speedway/api/competition-history";
import { getSeasonRiders } from "@/sports/speedway/api/history-store";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { RiderRaw } from "@/sports/speedway/data/schema";
import { SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import { seasonIdOf } from "@/sports/speedway/sim/history-match-id";

/** Every rider of a finished season with his club of that season. */

export type PastClub = {
  id: string;
  name: string;
  subName: string;
  color: string;
  icon: string;
};

export type PastRider = RiderRaw & { nation: string | undefined; team: PastClub };

export async function getPastRiders(season: HistorySeasonId): Promise<PastRider[]> {
  const seasonId = seasonIdOf(season) as SeasonId;
  const [history, roster] = await Promise.all([
    loadCompetitionsHistory(season),
    getSeasonRiders(seasonId, SEASON_FILES[seasonId]?.riders ?? []),
  ]);
  if (!history) return [];

  // riders.json names a club by its id or by its short code.
  const clubs = new Map<string, PastClub>();
  for (const [id, club] of Object.entries(history.clubs)) {
    clubs.set(id, { id, ...club });
    clubs.set(club.short, { id, ...club });
  }

  return roster.flatMap((rider) => {
    const team = clubs.get(rider.clubId);
    const nation = rider.nation ?? history.riders[rider.id]?.nation ?? undefined;
    return team ? [{ ...rider, nation, team }] : [];
  });
}
