import { loadCompetitionsHistory } from "@/sports/speedway/api/competition-history";
import { getHistoryPart, getHistorySeasons } from "@/sports/speedway/api/history-store";
import { loadLeagueHistory } from "@/sports/speedway/api/league-history";
import { SEASON_HISTORY } from "@/sports/speedway/data/history";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { PlaceEntry } from "@/sports/speedway/sim/history/medals";

/** Final places of the selected competitions in every finished season, and who took them. */

export type Holder = {
  id: string;
  name: string;
  color: string;
  icon: string;
};

export type HistoryPlaces = {
  entries: PlaceEntry[];
  /** Clubs, nations or riders, as they were in the latest season they took part in. */
  holders: Map<string, Holder>;
};

const isLeague = (competitionId: string) => /^(east|west)-/.test(competitionId);

async function ofSeason(season: HistorySeasonId, ids: readonly string[]) {
  const entries: PlaceEntry[] = [];
  const holders: Holder[] = [];

  if (ids.some(isLeague)) {
    // The final places of a league (also of a split one) are only in the club part.
    const [club, league] = await Promise.all([
      season === "1" ? SEASON_HISTORY[0]! : getHistoryPart(season, "club"),
      loadLeagueHistory(season),
    ]);
    for (const competition of club?.competitions ?? []) {
      if (!ids.includes(competition.id)) continue;
      for (const { teamId, place } of competition.places) {
        const team = league?.clubs[teamId];
        if (!team) continue;
        entries.push({ season, competitionId: competition.id, holderId: teamId, place });
        holders.push({ id: teamId, name: team.name, color: team.color, icon: team.icon });
      }
    }
    return { entries, holders };
  }

  const history = await loadCompetitionsHistory(season);
  for (const id of ids) {
    const competition = history?.competitions[id];
    if (!history || !competition) continue;
    for (const { clubId: holderId, place } of competition.places) {
      let holder: Holder | undefined;
      if (competition.scope === "nation") {
        const nation = history.nations[holderId];
        if (nation)
          holder = { id: holderId, name: nation.name, color: nation.color, icon: holderId };
      } else if (competition.scope === "rider") {
        const rider = history.riders[holderId];
        const club = rider && history.clubs[rider.clubId];
        if (rider && club) {
          holder = { id: holderId, name: rider.name, color: club.color, icon: club.icon };
        }
      } else {
        const club = history.clubs[holderId];
        if (club) holder = { id: holderId, name: club.name, color: club.color, icon: club.icon };
      }
      if (!holder) continue;
      entries.push({ season, competitionId: id, holderId, place });
      holders.push(holder);
    }
  }
  return { entries, holders };
}

export async function getHistoryPlaces(ids: readonly string[]): Promise<HistoryPlaces> {
  const seasons = await Promise.all(
    (await getHistorySeasons()).map((season) => ofSeason(season, ids)),
  );
  return {
    entries: seasons.flatMap((item) => item.entries),
    // Oldest first, so the latest name of a holder wins.
    holders: new Map(seasons.flatMap((item) => item.holders).map((holder) => [holder.id, holder])),
  };
}
