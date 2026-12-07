import type { TournamentResult, StoredTournament } from "@/sports/speedway/types/individual";
import type { IndividualFormat } from "../individual/format";
import { regularRanking } from "../individual/play";
import { tournamentPoints } from "../individual/tournament";
import type { IndividualRules } from "../individual/play";

/**
 * Classification of a Grand Prix round or of the GPE, in the shape the individual pages read.
 * GPE (no semi-finals): the table after the 20 heats. GP round: 1-4 the final (by place), 5-8 those
 * who dropped out of a semi-final (by the regular-round ranking, the semi-final only eliminates),
 * 9-16 by the regular-round ranking. A projection until the last heat is ridden.
 */
export function grandPrixResult(
  stored: StoredTournament,
  def: IndividualRules,
  format: IndividualFormat,
): TournamentResult {
  const ranking = regularRanking(stored, def);
  const rankOf = new Map(ranking.map((row) => [row.riderId, row.rank]));
  const byRank = (ids: readonly string[]) =>
    [...ids].sort((a, b) => rankOf.get(a)! - rankOf.get(b)!);

  const semifinals = format.heats.filter((heat) => heat.stage === "semifinal");
  const finalFormat = format.heats.find((heat) => heat.stage === "final");

  // Riders of every semi-final, from the ridden heat or projected from the regular ranking.
  const groups = semifinals.map((heat) => {
    const played = stored.heats.find((item) => item.number === heat.number);
    const ids = played
      ? played.riders.map((rider) => rider.riderId)
      : heat.gates.flatMap((gate) =>
          gate.kind === "regular-rank" ? (ranking[gate.rank - 1]?.riderId ?? []) : [],
        );
    return { ids, played };
  });

  const advancing = groups.flatMap(({ ids, played }) =>
    played
      ? [...played.riders]
          .sort((a, b) => a.position - b.position)
          .slice(0, 2)
          .map((rider) => rider.riderId)
      : byRank(ids).slice(0, 2),
  );

  const finalHeat = finalFormat
    ? stored.heats.find((heat) => heat.number === finalFormat.number)
    : undefined;
  const finalIds = finalFormat
    ? finalHeat
      ? finalHeat.riders.map((r) => r.riderId)
      : advancing
    : [];
  const finalOrder = finalHeat
    ? [...finalHeat.riders].sort((a, b) => a.position - b.position).map((r) => r.riderId)
    : byRank(finalIds);

  const inFinal = new Set(finalIds);
  const inSemifinal = new Set(groups.flatMap((group) => group.ids));
  const droppedOut = byRank([...inSemifinal].filter((id) => !inFinal.has(id)));
  const rest = ranking
    .map((row) => row.riderId)
    .filter((id) => !inFinal.has(id) && !inSemifinal.has(id));

  const points = tournamentPoints(stored.heats, stored.startOrder, def.scoring);
  const order = format.heats.some((heat) => heat.stage !== "regular")
    ? [...finalOrder, ...droppedOut, ...rest]
    : ranking.map((row) => row.riderId);

  const standings = order.map((riderId, i) => {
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

  return { complete: stored.heats.length >= format.heatsTotal, standings };
}

/** The tournament with its result brought up to date. Call it before every save. */
export const withGrandPrixResult = (
  stored: StoredTournament,
  def: IndividualRules,
  format: IndividualFormat,
): StoredTournament => ({ ...stored, result: grandPrixResult(stored, def, format) });
