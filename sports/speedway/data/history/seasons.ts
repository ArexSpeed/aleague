import { CURRENT_SEASON_NUMBER } from "../current-season";

/**
 * Season numbers of the History tab. Which of them are finished is known on the server only
 * (api/history-store.ts): season 1 is in the repo, later ones are saved by `End season`.
 */
export type HistorySeasonId = string;

/** Every season so far, the current one included. */
export const SEASON_NUMBERS: readonly string[] = Array.from(
  { length: Number(CURRENT_SEASON_NUMBER) },
  (_, i) => String(i + 1),
);

/** URL filter `season`. "" = not chosen: the page shows the latest finished season. */
export const SEASON_FILTER = {
  values: ["", ...SEASON_NUMBERS],
  default: "",
  tabs: ["history"],
};

export const historySeasonLabel = (id: HistorySeasonId) => `Season ${id}`;
