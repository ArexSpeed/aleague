import {
  CURRENT_SEASON_ID,
  CURRENT_SEASON_NUMBER,
  DEFAULT_SEASON_ID,
  seasonArray,
  seasonNumber,
  type SeasonId,
} from "./current-season";
import { season1Files } from "./season-1";
import { season2Files } from "./season-2";

export { CURRENT_SEASON_ID, type SeasonId };

export type SeasonFiles = typeof season2Files;

/**
 * Files of every known season: 1 and 2 from the repo, later ones are added from the database
 * (sim/ensure-season.ts).
 */
export const SEASON_FILES: Record<string, SeasonFiles> = {
  "season-1": season1Files as unknown as SeasonFiles,
  "season-2": season2Files,
};

/** Seasons up to the current one, oldest first. */
export const SEASON_IDS: SeasonId[] = seasonArray(() =>
  (Object.keys(SEASON_FILES) as SeasonId[])
    .filter((id) => Number(seasonNumber(id)) <= Number(CURRENT_SEASON_NUMBER))
    .sort((a, b) => Number(seasonNumber(a)) - Number(seasonNumber(b))),
);

/** Season 1: seeds, record ids and results are kept exactly as before the season column existed. */
export const FIRST_SEASON_ID: SeasonId = "season-1";

/** JSON files of the current season. */
export let CURRENT_FILES: SeasonFiles = SEASON_FILES[DEFAULT_SEASON_ID]!;

/** Only for `switchSeason` (data/season.ts), which also rebuilds the parsed data. */
export function setCurrentFiles(files: SeasonFiles) {
  CURRENT_FILES = files;
}
