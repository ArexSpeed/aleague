import { z } from "zod";

import { seasonHistorySchema } from "../types/club-history";
import season1 from "./history/season-1.json";

/**
 * Results of the finished seasons, oldest first. A finished season is added here after
 * scripts/build-archive.ts and scripts/build-club-history.ts have run for it.
 */
export const SEASON_HISTORY = z.array(seasonHistorySchema).parse([season1]);
