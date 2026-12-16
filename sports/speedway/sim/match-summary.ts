import { matchScore, type HeatRiderResult } from "@/sports/speedway/engine/v1";

import type { StoredMatch } from "./results-store";

/**
 * Short form of a match: everything that tables, the cup, the nation tables and rider statistics
 * read, without laps, times, squads and substitutions. It is saved next to the match (column
 * `summary`), so a page that only needs tables does not download whole matches.
 * Pure: the same match always gives the same summary.
 */

/** What one rider did on one side of one match. A rider appears only if he rode at least one heat. */
export type RiderLine = {
  id: string;
  side: HeatRiderResult["side"];
  heats: number;
  /** Heat points without the bonus (a 2+ is counted in `bonus`). */
  points: number;
  /** Heats in which the rider got the bonus (second place in a 5:1 heat). */
  bonus: number;
  /** How many times the rider finished 1st, 2nd, 3rd and 4th. */
  places: [number, number, number, number];
};

export type MatchSummary = {
  /** Shape of the summary. Raise it when the fields change, the backfill script recomputes older ones. */
  v: 1;
  /** Heats played so far (MATCH_HEATS = finished). */
  heats: number;
  /** Match score in heat points over the heats played so far. */
  home: number;
  away: number;
  /** Clubs of a match whose participants come from a draw (same rule as `StoredMatch`). */
  homeId?: string;
  awayId?: string;
  riders: RiderLine[];
};

export const SUMMARY_VERSION = 1;

/** Anything the table code can read: a whole match or its summary. */
export type MatchLike = StoredMatch | MatchSummary;

export function summarizeMatch(match: StoredMatch): MatchSummary {
  const lines = new Map<string, RiderLine>();
  for (const heat of match.heats) {
    for (const r of heat.riders) {
      const key = `${r.riderId}|${r.side}`;
      let line = lines.get(key);
      if (!line) {
        line = { id: r.riderId, side: r.side, heats: 0, points: 0, bonus: 0, places: [0, 0, 0, 0] };
        lines.set(key, line);
      }
      line.heats++;
      line.points += r.points;
      if (r.bonus) line.bonus++;
      line.places[r.position - 1]!++;
    }
  }

  const score = matchScore(match.heats);
  return {
    v: SUMMARY_VERSION,
    heats: match.heats.length,
    home: score.home,
    away: score.away,
    ...(match.homeId && match.awayId ? { homeId: match.homeId, awayId: match.awayId } : {}),
    riders: [...lines.values()],
  };
}

const isSummary = (match: MatchLike): match is MatchSummary => typeof match.heats === "number";

export const toSummary = (match: MatchLike): MatchSummary =>
  isSummary(match) ? match : summarizeMatch(match);

/** Heats played so far. */
export const heatsPlayed = (match: MatchLike): number =>
  isSummary(match) ? match.heats : match.heats.length;

/** Score in heat points over the heats played so far. */
export const scoreOf = (match: MatchLike): { home: number; away: number } =>
  isSummary(match) ? { home: match.home, away: match.away } : matchScore(match.heats);
