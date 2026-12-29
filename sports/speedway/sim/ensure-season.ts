import { cache } from "react";
import { connection } from "next/server";

import { DEFAULT_SEASON_ID, seasonNumber, type SeasonId } from "../data/current-season";
import { switchSeason } from "../data/season";
import { SEASON_FILES, type SeasonFiles } from "../data/seasons";
import { readSeasonFilesData, readSeasonIndex } from "./season-store";

/** Version of the files already loaded into SEASON_FILES by this server process. */
const loaded = new Map<string, string>();

async function load(): Promise<void> {
  // Without a database the app runs the repo season, also in prerendered pages.
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  await connection();

  let current: SeasonId = DEFAULT_SEASON_ID;
  for (const { seasonId, savedAt } of await readSeasonIndex()) {
    // Only seasons with saved files (from season 3 on) come from the database.
    if (!savedAt) continue;
    if (loaded.get(seasonId) !== savedAt) {
      SEASON_FILES[seasonId] = (await readSeasonFilesData(seasonId)) as SeasonFiles;
      loaded.set(seasonId, savedAt);
    }
    if (Number(seasonNumber(seasonId)) > Number(seasonNumber(current))) {
      current = seasonId as SeasonId;
    }
  }
  switchSeason(current);
}

/**
 * Makes the season data of this server process match the database. Await it at every entry point
 * (page, layout, server action) BEFORE reading anything from data/season.ts.
 */
export const ensureSeason = cache(load);
