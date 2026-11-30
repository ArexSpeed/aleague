import { classifyRegioMatch, type RegioMatchResult } from "./match-result";
import type { RegioTableRow } from "./table";

export type RegioFinalParticipants =
  | { status: "pending"; reason: string }
  /** [host, guest 1, guest 2, guest 3] = the 1st to 4th club of the group table. */
  | { status: "resolved"; participants: string[] };

/**
 * Clubs of the group final: the best `size` of the table once every match of the group is played.
 * The host is the first of them; the rest follow the table (teams II-IV).
 */
export function resolveRegioFinal(
  table: readonly RegioTableRow[],
  playedMatches: number,
  totalMatches: number,
  size = 4,
): RegioFinalParticipants {
  if (playedMatches < totalMatches) {
    return {
      status: "pending",
      reason: `${totalMatches - playedMatches} group matches left`,
    };
  }
  return { status: "resolved", participants: table.slice(0, size).map((row) => row.clubId) };
}

/** Winner of the group = first club of the final classification. Null while the final is not played. */
export function regioFinalWinner(final: RegioMatchResult | undefined): string | null {
  return final ? (classifyRegioMatch(final)[0]?.clubId ?? null) : null;
}
