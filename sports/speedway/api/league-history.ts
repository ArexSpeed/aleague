import season1League from "@/sports/speedway/data/history/season-1-league.json";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { TeamRef } from "@/sports/speedway/types/fixtures";
import type { LeagueTeam } from "@/sports/speedway/types/league";
import { leagueHistorySchema, type StoredHistory } from "@/sports/speedway/types/history";
import { getHistoryPart } from "./history-store";
import { resolveLeagueIds, type LeagueTableGroup } from "./league";

/**
 * League history of finished seasons. Read from a file built once by
 * scripts/build-league-history.ts, so it does not depend on the season the app runs now.
 */

type SeasonHistory = StoredHistory["league"];

const season1 = leagueHistorySchema.parse(season1League);

/** Season 1 from the repo, later seasons from the database. null = not finished. */
export async function loadLeagueHistory(season: HistorySeasonId): Promise<SeasonHistory | null> {
  if (season === "1") return season1;
  return getHistoryPart(season, "league");
}

/** Where a history match is played: league, round and clubs. null = no such match in that season. */
export async function getHistoryFixture(season: HistorySeasonId, fixtureId: string) {
  const history = await loadLeagueHistory(season);
  for (const [competitionId, league] of Object.entries(history?.leagues ?? {})) {
    if (!fixtureId.startsWith(`${competitionId}-`)) continue;
    const found = league.fixtures.find((f) => f.id === fixtureId);
    if (found) {
      return {
        competitionId,
        matchday: found.matchday,
        homeId: found.homeId,
        awayId: found.awayId,
      };
    }
  }
  return null;
}

export type HistoryFixture = {
  id: string;
  matchday: number;
  home: TeamRef;
  away: TeamRef;
  homeScore: number;
  awayScore: number;
};

export type LeagueHistory = { tables: LeagueTableGroup[]; fixtures: HistoryFixture[] };

/** Final tables and all matches of the selected league(s) in a finished season. `group` is the League sub-filter. */
export async function getLeagueHistory(
  season: HistorySeasonId,
  group?: string,
): Promise<LeagueHistory> {
  const history = await loadLeagueHistory(season);
  if (!history) return { tables: [], fixtures: [] };
  const refOf = (id: string): TeamRef => {
    const club = history.clubs[id];
    if (!club) throw new Error(`History ${season}: unknown club "${id}"`);
    return {
      id,
      name: club.name,
      subName: club.subName,
      short: club.short,
      color: club.color,
      badgeIcon: club.icon,
    };
  };

  const tables: LeagueTableGroup[] = [];
  const fixtures: HistoryFixture[] = [];

  for (const leagueId of resolveLeagueIds(group)) {
    const league = history.leagues[leagueId];
    if (!league) continue;

    for (const table of league.tables) {
      tables.push({
        id: `${leagueId}-${table.id}`,
        title: table.title,
        teams: table.rows.map((row): LeagueTeam => {
          const team = refOf(row.clubId);
          return {
            id: team.id,
            name: team.name,
            subName: team.subName ?? "",
            short: team.short,
            color: team.color,
            colorGradient: "from-slate-500 to-slate-700",
            badgeIcon: team.badgeIcon ?? "",
            pos: row.pos,
            zone: row.zone,
            ...row.stats,
          };
        }),
      });
    }

    for (const f of league.fixtures) {
      fixtures.push({
        id: f.id,
        matchday: f.matchday,
        home: refOf(f.homeId),
        away: refOf(f.awayId),
        homeScore: f.homeScore,
        awayScore: f.awayScore,
      });
    }
  }

  return { tables, fixtures };
}
