import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { seasonNumber } from "@/sports/speedway/data/current-season";

import { readSeasonRows } from "../results-store";
import { readSeasonIndex, readSeasonStatus } from "../season-store";

/** Rows that are not results: rider edits and picked squads. */
const NOT_RESULTS = ["roster-", "squad-"];

/**
 * A season started by `Start new season` (saved in the database) can be undone while it has no
 * results. Its rider edits and squads are deleted with it.
 */
export async function canUndoSeasonStart(): Promise<boolean> {
  const rows = await readSeasonRows();
  const started = (await readSeasonIndex()).some(
    (season) => season.seasonId === CURRENT_SEASON_ID && season.savedAt,
  );
  if (!started || Number(seasonNumber(CURRENT_SEASON_ID)) < 3) return false;
  if ((await readSeasonStatus()) !== "active") return false;
  return rows.every(
    (row) => !row.data || NOT_RESULTS.some((prefix) => row.fixture_id.startsWith(prefix)),
  );
}
