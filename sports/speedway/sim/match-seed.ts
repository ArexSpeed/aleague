import { FIRST_SEASON_ID } from "../data/seasons";

/**
 * Seed of a match: the fixture id, with the season in front from season 2 on, so the same fixture id
 * in two seasons does not give the same match. Season 1 keeps the bare fixture id (its matches are
 * already played). A reset (`attempt` > 0) gives a different match.
 */
export function matchSeed(seasonId: string, fixtureId: string, attempt: number): string {
  const base = seasonId === FIRST_SEASON_ID ? fixtureId : `${seasonId}:${fixtureId}`;
  return attempt === 0 ? base : `${base}:${attempt}`;
}
