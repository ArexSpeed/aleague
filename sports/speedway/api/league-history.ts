import { z } from "zod";

import season1League from "@/sports/speedway/data/history/season-1-league.json";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { TeamRef } from "@/sports/speedway/types/fixtures";
import { leagueTeamSchema, type LeagueTeam } from "@/sports/speedway/types/league";
import { resolveLeagueIds, type LeagueTableGroup } from "./league";

/**
 * League history of finished seasons. Read from a file built once by
 * scripts/build-league-history.ts, so it does not depend on the season the app runs now.
 */

const statsSchema = leagueTeamSchema.pick({
  games: true,
  pointsPlus: true,
  pointsMinus: true,
  bilans: true,
  won: true,
  draw: true,
  lose: true,
  bonus: true,
  points: true,
  home: true,
  away: true,
  matches: true,
});

const historySchema = z.object({
  seasonId: z.string(),
  clubs: z.record(
    z.string(),
    z.object({
      name: z.string(),
      subName: z.string(),
      short: z.string(),
      color: z.string(),
      icon: z.string(),
    }),
  ),
  leagues: z.record(
    z.string(),
    z.object({
      tables: z.array(
        z.object({
          id: z.string(),
          title: z.string().nullable(),
          rows: z.array(
            z.object({
              pos: z.number(),
              clubId: z.string(),
              zone: z.enum(["promotion", "relegation", "none"]),
              stats: statsSchema,
            }),
          ),
        }),
      ),
      fixtures: z.array(
        z.object({
          id: z.string(),
          matchday: z.number(),
          homeId: z.string(),
          awayId: z.string(),
          homeScore: z.number(),
          awayScore: z.number(),
        }),
      ),
    }),
  ),
});

type SeasonHistory = z.infer<typeof historySchema>;

/** One file per finished season. */
const FILES: Record<HistorySeasonId, unknown> = { "1": season1League };

const parsed = new Map<HistorySeasonId, SeasonHistory>();
function load(season: HistorySeasonId): SeasonHistory {
  let history = parsed.get(season);
  if (!history) {
    history = historySchema.parse(FILES[season]);
    parsed.set(season, history);
  }
  return history;
}

/** Where a history match is played: league, round and clubs. null = no such match in that season. */
export function getHistoryFixture(season: HistorySeasonId, fixtureId: string) {
  for (const [competitionId, league] of Object.entries(load(season).leagues)) {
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
export function getLeagueHistory(season: HistorySeasonId, group?: string): LeagueHistory {
  const history = load(season);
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
