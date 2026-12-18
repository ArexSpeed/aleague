/**
 * Finished seasons that the History tab can show. Add the id here (and the data file in
 * api/league-history.ts) when a season is finished and its history file is built
 * (scripts/build-league-history.ts). The current season is never listed.
 */
export const HISTORY_SEASON_IDS = ["1"] as const;

export type HistorySeasonId = (typeof HISTORY_SEASON_IDS)[number];

/** Shown first in the History tab. */
export const LATEST_HISTORY_SEASON: HistorySeasonId = "1";

export const historySeasonLabel = (id: HistorySeasonId) => `Season ${id}`;
