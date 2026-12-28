/**
 * The season the app runs now. Alone in its file, so client code can read it without the season data.
 */
export const CURRENT_SEASON_ID = "season-2";

/** "season-2" -> "2": the number used in `s<season>-<fixture id>` and in the URL. */
export const CURRENT_SEASON_NUMBER = CURRENT_SEASON_ID.replace("season-", "");
