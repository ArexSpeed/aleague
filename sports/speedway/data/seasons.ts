import { season1Files } from "./season-1";
import { season2Files } from "./season-2";

/**
 * The only place that decides which season the app runs.
 * Season 2 (stage 5): add `data/season-2/index.ts`, register it below and change CURRENT_SEASON_ID.
 */
export const SEASON_FILES = {
  "season-1": season1Files,
  "season-2": season2Files,
} as const;

export type SeasonId = keyof typeof SEASON_FILES;

/** Season 1: seeds, record ids and results are kept exactly as before the season column existed. */
export const FIRST_SEASON_ID: SeasonId = "season-1";

/** The season shown and simulated now. It is also the `season_id` of every row read or written. */
export const CURRENT_SEASON_ID: SeasonId = "season-2";

/** JSON files of the current season. */
export const CURRENT_FILES = SEASON_FILES[CURRENT_SEASON_ID];
