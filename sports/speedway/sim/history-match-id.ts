import { HISTORY_SEASON_IDS, type HistorySeasonId } from "../data/history/seasons";

/**
 * Id of a match of a finished season (History tab): `s<season>-<fixture id>`, e.g. `s1-west-gold-regular-01-1`.
 * The same fixture id exists in every season, the number tells which season's match it is.
 * Matches of the current season keep their bare fixture id. Pure and client-safe.
 */

export const historyMatchId = (season: HistorySeasonId, fixtureId: string) =>
  `s${season}-${fixtureId}`;

export function parseHistoryMatchId(
  id: string,
): { season: HistorySeasonId; fixtureId: string } | null {
  const found = /^s(\d+)-(.+)$/.exec(id);
  const season = HISTORY_SEASON_IDS.find((item) => item === found?.[1]);
  return found && season ? { season, fixtureId: found[2]! } : null;
}

/** Id of the season in data/seasons.ts and in the `season_id` column: "1" -> "season-1". */
export const seasonIdOf = (season: HistorySeasonId) => `season-${season}`;
