import { CURRENT_SEASON_NUMBER } from "../data/current-season";
import { SEASON_NUMBERS, type HistorySeasonId } from "../data/history/seasons";

/**
 * Id of a match of a finished season (History tab): `s<season>-<fixture id>`, e.g. `s1-west-gold-regular-01-1`.
 * The same fixture id exists in every season, the number tells which season's match it is.
 * The current season's matches are opened by the same form (`s2-...`, see api/match-links.ts), but
 * inside the app they keep the bare fixture id (database key, seed, fixtures): the page strips the prefix.
 * Pure and client-safe.
 */

export const historyMatchId = (season: HistorySeasonId, fixtureId: string) =>
  `s${season}-${fixtureId}`;

export function parseHistoryMatchId(
  id: string,
): { season: HistorySeasonId; fixtureId: string } | null {
  const found = /^s(\d+)-(.+)$/.exec(id);
  // The current season is not history, also after `End season`: its pages read the live data.
  const season = SEASON_NUMBERS.find(
    (item) => item === found?.[1] && item !== CURRENT_SEASON_NUMBER,
  );
  return found && season ? { season, fixtureId: found[2]! } : null;
}

/** Id of the season in data/seasons.ts and in the `season_id` column: "1" -> "season-1". */
export const seasonIdOf = (season: HistorySeasonId) => `season-${season}`;

/** Page id of a current-season match: `s<season>-<fixture id>`. An id that already has a season is kept. */
export const publicMatchId = (currentSeason: string, fixtureId: string) =>
  /^s\d+-/.test(fixtureId) ? fixtureId : `s${currentSeason}-${fixtureId}`;

/** The reverse for the current season only: `s2-x` -> `x`. Other ids are returned unchanged. */
export function stripSeasonPrefix(currentSeason: string, pageId: string): string {
  const prefix = `s${currentSeason}-`;
  return pageId.startsWith(prefix) ? pageId.slice(prefix.length) : pageId;
}
