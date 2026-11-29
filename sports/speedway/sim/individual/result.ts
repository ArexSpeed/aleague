import type {
  IndividualDefinition,
  StoredTournament,
  TournamentResult,
} from "@/sports/speedway/types/individual";
import { INDIVIDUAL_16 } from "./format";
import { regularRanking } from "./play";
import { finalists, qualify, tournamentPoints } from "./tournament";

/**
 * Classification of a tournament and the points of every rider, the way the cycle table reads them.
 * Places: 1-4 from the final (by place in the final), 5-6 the two who dropped out of the semi-final
 * (by the regular-round ranking: the semi-final gives no points, it only eliminates), 7-16 by the
 * regular-round ranking. Until the tournament is finished this is a projection (`complete: false`).
 */
export function tournamentResult(
  stored: StoredTournament,
  def: IndividualDefinition,
): TournamentResult {
  const ranking = regularRanking(stored, def);
  const rankOf = new Map(ranking.map((row) => [row.riderId, row.rank]));
  const byRank = (ids: readonly string[]) =>
    [...ids].sort((a, b) => rankOf.get(a)! - rankOf.get(b)!);

  const { direct, semifinal } = qualify(ranking, def.stages);
  const semifinalHeat = stored.heats.find((heat) => heat.stage === "semifinal");
  const finalHeat = stored.heats.find((heat) => heat.stage === "final");

  const finalIds = finalHeat
    ? finalHeat.riders.map((rider) => rider.riderId)
    : finalists(direct, semifinalHeat, def.stages);
  const semifinalIds = semifinalHeat
    ? semifinalHeat.riders.map((rider) => rider.riderId)
    : semifinal;

  const inFinal = new Set(finalIds);
  const inSemifinal = new Set(semifinalIds);
  const finalOrder = finalHeat
    ? [...finalHeat.riders].sort((a, b) => a.position - b.position).map((rider) => rider.riderId)
    : byRank(finalIds);
  const droppedOut = byRank(semifinalIds.filter((id) => !inFinal.has(id)));
  const rest = ranking
    .map((row) => row.riderId)
    .filter((id) => !inFinal.has(id) && !inSemifinal.has(id));

  const points = tournamentPoints(stored.heats, stored.startOrder, def.scoring);
  const standings = [...finalOrder, ...droppedOut, ...rest].map((riderId, i) => {
    const row = points.get(riderId)!;
    return {
      riderId,
      place: i + 1,
      startNumber: stored.startOrder.indexOf(riderId) + 1,
      stage: inFinal.has(riderId)
        ? ("final" as const)
        : inSemifinal.has(riderId)
          ? ("semifinal" as const)
          : ("regular" as const),
      regular: row.regular,
      semifinal: row.semifinal,
      final: row.final,
      total: row.total,
    };
  });

  return { complete: stored.heats.length >= INDIVIDUAL_16.heatsTotal, standings };
}

/** The tournament with its result brought up to date. Call it before every save. */
export const withResult = (
  stored: StoredTournament,
  def: IndividualDefinition,
): StoredTournament => ({ ...stored, result: tournamentResult(stored, def) });
