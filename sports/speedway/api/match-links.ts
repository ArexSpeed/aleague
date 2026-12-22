import { sportPath } from "@/lib/paths";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { publicMatchId, stripSeasonPrefix } from "@/sports/speedway/sim/history-match-id";

/** "season-2" -> "2": the number used in `s<season>-<fixture id>`. */
const CURRENT_SEASON_NUMBER = CURRENT_SEASON_ID.replace("season-", "");

/**
 * Link to a match page. Every match is opened by `s<season>-<fixture id>`, also in the current season,
 * so a saved link keeps pointing at the same match when a new season starts.
 * Ids that already carry a season (History) are left as they are.
 */
export const matchHref = (fixtureId: string) =>
  sportPath("speedway", `matches/${publicMatchId(CURRENT_SEASON_NUMBER, fixtureId)}`);

/**
 * Fixture id of a match page id of the current season (`s2-west-gold-regular-01-1` -> `west-gold-regular-01-1`).
 * A bare id (old link) stays as it is; so does the id of a finished season (History).
 */
export const currentFixtureId = (pageId: string) => stripSeasonPrefix(CURRENT_SEASON_NUMBER, pageId);
