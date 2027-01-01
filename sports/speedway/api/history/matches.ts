import { loadCompetitionsHistory } from "@/sports/speedway/api/competition-history";
import { getHistorySeasons } from "@/sports/speedway/api/history-store";
import { loadLeagueHistory } from "@/sports/speedway/api/league-history";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { PastMatch, PastStage } from "@/sports/speedway/sim/history/types";
import type { Holder } from "./places";

/** Matches and tournament heats of the selected competitions in every finished season. */

export type HistoryMatches = {
  matches: PastMatch[];
  stages: PastStage[];
  /** Clubs and nations, as they were in the latest season. */
  teams: Map<string, Holder>;
};

const isLeague = (competitionId: string) => /^(east|west)-/.test(competitionId);

async function ofSeason(season: HistorySeasonId, ids: readonly string[]) {
  // By match id: the Nation Games knockout is saved both as a fixture and as a leg.
  const matches = new Map<string, PastMatch>();
  const stages: PastStage[] = [];
  const teams: Holder[] = [];
  // A club and a nation may share an id, so only one kind of team is collected.
  const ofNations = ids.every((id) => id.startsWith("nation-"));
  const add = (competitionId: string, match: Omit<PastMatch, "season" | "competitionId">) => {
    const { id, homeId, awayId, homeScore, awayScore } = match;
    matches.set(id, { season, competitionId, id, homeId, awayId, homeScore, awayScore });
  };

  if (ids.some(isLeague)) {
    const league = await loadLeagueHistory(season);
    for (const [id, club] of Object.entries(league?.clubs ?? {})) {
      teams.push({ id, name: club.name, color: club.color, icon: club.icon });
    }
    for (const id of ids) {
      for (const fixture of league?.leagues[id]?.fixtures ?? []) add(id, fixture);
    }
  }

  if (ids.some((id) => !isLeague(id))) {
    const history = await loadCompetitionsHistory(season);
    for (const [id, club] of ofNations ? [] : Object.entries(history?.clubs ?? {})) {
      teams.push({ id, name: club.name, color: club.color, icon: club.icon });
    }
    for (const [id, nation] of ofNations ? Object.entries(history?.nations ?? {}) : []) {
      teams.push({ id, name: nation.name, color: nation.color, icon: id });
    }
    for (const id of ids) {
      const competition = history?.competitions[id];
      for (const fixture of competition?.fixtures ?? []) add(id, fixture);
      for (const round of competition?.rounds ?? []) {
        for (const pair of round.pairs) for (const leg of pair.legs) add(id, leg);
      }
      for (const stage of competition?.stages ?? []) {
        stages.push({
          season,
          competitionId: id,
          id: stage.id,
          rows: stage.rows.map((row) => ({
            teamId: row.clubId,
            position: row.position,
            points: row.points,
          })),
        });
      }
    }
  }

  return { matches: [...matches.values()], stages, teams };
}

export async function getHistoryMatches(ids: readonly string[]): Promise<HistoryMatches> {
  const seasons = await Promise.all(
    (await getHistorySeasons()).map((season) => ofSeason(season, ids)),
  );
  return {
    matches: seasons.flatMap((item) => item.matches),
    stages: seasons.flatMap((item) => item.stages),
    teams: new Map(seasons.flatMap((item) => item.teams).map((team) => [team.id, team])),
  };
}
