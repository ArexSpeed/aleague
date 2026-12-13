import { REGIO_DEFINITION, REGIO_GROUPS } from "@/sports/speedway/data/season";
import { getDeterministicDefaultClubOrder } from "../club-ranking";
import type { RegioFixture, RegioGroup } from "../../types/regio";
import { resolveRegioFinal } from "./final";
import type { RegioMatchResult } from "./match-result";
import { rankRegioGroup, type RegioTableRow } from "./table";

/** Group tables and match participants calculated from the finished matches. No I/O. */

export type RegioGroupState = { table: RegioTableRow[]; played: number; total: number };

/** Table of one group from its finished group matches. Before any match it follows the club numbers. */
export function regioGroupState(
  group: RegioGroup,
  results: readonly RegioMatchResult[],
): RegioGroupState {
  const matches = results.filter(
    (match) => match.group === group.number && match.round !== REGIO_DEFINITION.final.id,
  );
  // Temporary club ranking (Elo comes later): it breaks the last ties once matches are played.
  const ranking = new Map(getDeterministicDefaultClubOrder().map((id, i) => [id, i]));
  const table = rankRegioGroup(
    group.clubIds.map((clubId, i) => ({
      clubId,
      order: matches.length === 0 ? i : (ranking.get(clubId) ?? Number.MAX_SAFE_INTEGER),
    })),
    matches,
  );
  return { table, played: matches.length, total: REGIO_DEFINITION.rounds.length };
}

/** Clubs of a match as [host, guest 1, guest 2, guest 3]; null while the final waits for its group. */
export function regioParticipants(
  fixture: RegioFixture,
  results: readonly RegioMatchResult[],
): string[] | null {
  if (fixture.round !== REGIO_DEFINITION.final.id) {
    return fixture.participants.every((id) => id !== null)
      ? (fixture.participants as string[])
      : null;
  }
  const group = REGIO_GROUPS.find((item) => item.number === fixture.group)!;
  const { table, played, total } = regioGroupState(group, results);
  const final = resolveRegioFinal(table, played, total, REGIO_DEFINITION.final.size);
  return final.status === "resolved" ? final.participants : null;
}
