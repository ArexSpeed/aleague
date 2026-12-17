import { parseHistoryMatchId } from "./history-match-id";
export type MatchCapabilities = { simulate: boolean; editLineup: boolean };

export const SIM_UNAVAILABLE_ERROR = "Simulation is not available for this competition yet";
export const SIM_UNAVAILABLE_HINT = "Not available for this competition yet";

/**
 * Nations competitions that have a match format (docs/match-format/nation-league.md). Fours and
 * Pairs have their own actions. Client-safe: no data imports, only the tag in the fixture id.
 */
const NATION_TAGS_WITH_FORMAT = ["nation-league", "nation-junior", "nation-games"];

/** What the test tools may do with a match. */
export function matchCapabilities(fixtureId: string): MatchCapabilities {
  // A match of a finished season is read-only.
  if (parseHistoryMatchId(fixtureId)) return { simulate: false, editLineup: false };
  // Multi-nation matches have their own actions: the two-sided tools never apply to them.
  if (!fixtureId.startsWith("nation-")) return { simulate: true, editLineup: true };
  const open = NATION_TAGS_WITH_FORMAT.some((tag) => fixtureId.startsWith(`${tag}-`));
  return { simulate: open, editLineup: open };
}
