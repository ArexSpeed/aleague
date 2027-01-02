import { CURRENT_SEASON_NUMBER, seasonArray } from "../current-season";

/**
 * Season numbers of the History page. Which of them are finished is known on the server only
 * (api/history-store.ts): season 1 is in the repo, later ones are saved by `End season`.
 */
export type HistorySeasonId = string;

/** Every season so far, the current one included. */
export const SEASON_NUMBERS: readonly string[] = seasonArray(() =>
  Array.from({ length: Number(CURRENT_SEASON_NUMBER) }, (_, i) => String(i + 1)),
);

export const historySeasonLabel = (id: HistorySeasonId) => `Season ${id}`;
