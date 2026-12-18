import { z } from "zod";

import season1Competitions from "@/sports/speedway/data/history/season-1-competitions.json";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";

/**
 * History of the non-league competitions of finished seasons (Cup, SuperCup, ...). Read from a file
 * built once by scripts/build-competitions-history.ts, so it does not depend on the season the app
 * runs now. The League history has its own file and API (league-history.ts).
 */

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
  competitions: z.record(
    z.string(),
    z.object({
      name: z.string(),
      kind: z.string(),
      places: z.array(z.object({ place: z.number(), clubId: z.string() })),
      table: z
        .array(
          z.object({
            pos: z.number(),
            clubId: z.string(),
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

export type CompetitionHistory = {
  name: string;
  champion: HistoryClub | null;
  /** Empty when the competition has no table (SuperCup). */
  table: HistoryTableRow[];
  /** Empty when the competition has no bracket. */
  rounds: HistoryRound[];
};

/** Competition ids as in the season archive. */
export type HistoryCompetitionId = "cup-cup" | "cup-supercup";

/** Final table, rounds and champion of one competition in a finished season. null = not in that season's file. */
export function getCompetitionHistory(
  season: HistorySeasonId,
  competitionId: HistoryCompetitionId,
): CompetitionHistory | null {
  const history = load(season);
  const competition = history.competitions[competitionId];
  if (!competition) return null;

  const clubOf = (id: string): HistoryClub => {
    const club = history.clubs[id];
    if (!club) throw new Error(`History ${season}: unknown club "${id}"`);
    return { id, ...club };
  };

  return {
    name: competition.name,
    champion: competition.places[0] ? clubOf(competition.places[0].clubId) : null,
    table: (competition.table ?? []).map((row) => ({
      pos: row.pos,
      club: clubOf(row.clubId),
      games: row.games,
      won: row.won,
      draw: row.draw,
      lost: row.lose,
      pointsPlus: row.pointsPlus,
      pointsMinus: row.pointsMinus,
      bilans: row.bilans,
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
