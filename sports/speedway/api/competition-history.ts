import { z } from "zod";

import season1Competitions from "@/sports/speedway/data/history/season-1-competitions.json";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { leagueTeamSchema } from "@/sports/speedway/types/league";

/**
 * History of the non-league competitions of finished seasons (Cup, SuperCup, ...). Read from a file
 * built once by scripts/build-competitions-history.ts, so it does not depend on the season the app
 * runs now. The League history has its own file and API (league-history.ts).
 */

/** League table numbers of a nation (Nation League and Junior): the same as a club league row. */
const leagueStatsSchema = leagueTeamSchema.pick({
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

export type HistoryLeagueStats = z.infer<typeof leagueStatsSchema>;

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
  /** Nations by code, for the nation competitions. */
  nations: z.record(z.string(), z.object({ name: z.string(), color: z.string() })).default({}),
  competitions: z.record(
    z.string(),
    z.object({
      name: z.string(),
      kind: z.string(),
      /** Who the ids of places, rows and pairs are: club ids or nation codes. */
      scope: z.enum(["club", "nation"]),
      places: z.array(z.object({ place: z.number(), clubId: z.string() })),
      stages: z
        .array(
          z.object({
            id: z.string(),
            rows: z.array(
              z.object({ clubId: z.string(), position: z.number(), points: z.number() }),
            ),
          }),
        )
        .optional(),
      table: z
        .array(
          z.object({
            pos: z.number(),
            clubId: z.string(),
            /** Nation Games: group of the row (A / B). */
            group: z.string().optional(),
            stats: leagueStatsSchema.optional(),
            games: z.number(),
            won: z.number(),
            draw: z.number(),
            lose: z.number(),
            pointsPlus: z.number(),
            pointsMinus: z.number(),
            bilans: z.number(),
          }),
        )
        .optional(),
      rounds: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            pairs: z.array(
              z.object({
                id: z.string(),
                first: z.string().nullable(),
                second: z.string().nullable(),
                score: z.object({ first: z.number(), second: z.number() }).nullable(),
                winner: z.string().nullable(),
              }),
            ),
          }),
        )
        .optional(),
    }),
  ),
});

type SeasonHistory = z.infer<typeof historySchema>;

/** One file per finished season. */
const FILES: Record<HistorySeasonId, unknown> = { "1": season1Competitions };

const parsed = new Map<HistorySeasonId, SeasonHistory>();
function load(season: HistorySeasonId): SeasonHistory {
  let history = parsed.get(season);
  if (!history) {
    history = historySchema.parse(FILES[season]);
    parsed.set(season, history);
  }
  return history;
}

export type HistoryClub = {
  id: string;
  name: string;
  subName: string;
  short: string;
  color: string;
  icon: string;
};

export type HistoryTableRow = {
  pos: number;
  club: HistoryClub;
  group: string | null;
  /** Only the nation League and Junior tables (Home / Away, bonus). */
  stats: HistoryLeagueStats | null;
  games: number;
  won: number;
  draw: number;
  lost: number;
  pointsPlus: number;
  pointsMinus: number;
  bilans: number;
};

export type HistoryPair = {
  id: string;
  first: HistoryClub;
  second: HistoryClub;
  /** Heat points over the legs. */
  score: { first: number; second: number } | null;
  winnerId: string | null;
};

export type HistoryRound = { id: string; label: string; pairs: HistoryPair[] };

export type HistoryPlace = { place: number; team: HistoryClub };

export type HistoryStage = {
  /** Without the competition prefix: r1-1, r2-3, sf-1, final. */
  id: string;
  rows: { club: HistoryClub; position: number; points: number }[];
};

export type CompetitionHistory = {
  name: string;
  champion: HistoryClub | null;
  /** Final classification, from the 1st place. */
  places: HistoryPlace[];
  /** Empty when the competition has no table (SuperCup). */
  table: HistoryTableRow[];
  /** Empty when the competition has no bracket. */
  rounds: HistoryRound[];
  /** Tournaments: results of every round group, in the order they were ridden. Empty elsewhere. */
  stages: HistoryStage[];
};

/** Competition ids as in the season archive. */
export type HistoryCompetitionId =
  | "cup-cup"
  | "cup-supercup"
  | "nation-league"
  | "nation-junior"
  | "nation-games"
  | "nation-fours"
  | "nation-junior-fours"
  | "nation-pairs"
  | "nation-junior-pairs"
  | "tournaments-pairs"
  | "tournaments-fours"
  | "tournaments-regio-g1"
  | "tournaments-regio-g2"
  | "tournaments-regio-g3"
  | "tournaments-regio-g4"
  | "tournaments-regio-g5"
  | "tournaments-regio-g6"
  | "tournaments-regio-g7"
  | "tournaments-regio-g8";

/** Final table, rounds and champion of one competition in a finished season. null = not in that season's file. */
export function getCompetitionHistory(
  season: HistorySeasonId,
  competitionId: HistoryCompetitionId,
): CompetitionHistory | null {
  const history = load(season);
  const competition = history.competitions[competitionId];
  if (!competition) return null;

  const clubOf = (id: string): HistoryClub => {
    if (competition.scope === "nation") {
      const nation = history.nations[id];
      if (!nation) throw new Error(`History ${season}: unknown nation "${id}"`);
      return { id, name: nation.name, subName: "", short: id, color: nation.color, icon: id };
    }
    const club = history.clubs[id];
    if (!club) throw new Error(`History ${season}: unknown club "${id}"`);
    return { id, ...club };
  };

  return {
    name: competition.name,
    champion: competition.places[0] ? clubOf(competition.places[0].clubId) : null,
    places: competition.places.map((p) => ({ place: p.place, team: clubOf(p.clubId) })),
    table: (competition.table ?? []).map((row) => ({
      pos: row.pos,
      club: clubOf(row.clubId),
      group: row.group ?? null,
      stats: row.stats ?? null,
      games: row.games,
      won: row.won,
      draw: row.draw,
      lost: row.lose,
      pointsPlus: row.pointsPlus,
      pointsMinus: row.pointsMinus,
      bilans: row.bilans,
    })),
    stages: (competition.stages ?? []).map((stage) => ({
      id: stage.id,
      rows: stage.rows.map((row) => ({
        club: clubOf(row.clubId),
        position: row.position,
        points: row.points,
      })),
    })),
    rounds: (competition.rounds ?? []).map((round) => ({
      id: round.id,
      label: round.label,
      pairs: round.pairs.flatMap((pair) =>
        pair.first && pair.second
          ? [
              {
                id: pair.id,
                first: clubOf(pair.first),
                second: clubOf(pair.second),
                score: pair.score,
                winnerId: pair.winner,
              },
            ]
          : [],
      ),
    })),
  };
}
