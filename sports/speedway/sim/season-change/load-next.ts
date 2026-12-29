import { CURRENT_FILES, CURRENT_SEASON_ID, type SeasonId } from "@/sports/speedway/data/seasons";
import { seasonNumber } from "@/sports/speedway/data/current-season";

import { buildSeasonArchive } from "../archive/build";
import { readSeasonRows } from "../results-store";
import { ridersWithEdits } from "../season-end/input";
import { readSeasonResults } from "../season-end/snapshot";
import { buildNextSeason } from "./build-next";

/**
 * The next season built from the database rows of the current one. The preview and
 * `Start new season` both use it, so what is shown is what gets saved. Saves nothing.
 */
export async function loadNextSeason() {
  const rows = await readSeasonRows();
  const fromId = CURRENT_SEASON_ID;
  const files = CURRENT_FILES;
  const season = Number(seasonNumber(fromId)) + 1;
  const { matches, records } = readSeasonResults(fromId, rows);
  const riders = ridersWithEdits(files.riders, fromId, rows);
  const next = buildNextSeason({
    files,
    riders,
    archive: buildSeasonArchive({ seasonId: fromId, matches, records }),
    season,
  });
  return { fromId, toId: `season-${season}` as SeasonId, previousRiders: riders, rows, ...next };
}
