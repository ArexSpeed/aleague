import type { StoredTournament, TournamentStanding } from "@/sports/speedway/types/individual";
import type { IndividualRules } from "@/sports/speedway/sim/individual/play";
import { regularRanking } from "@/sports/speedway/sim/individual/play";
import { GRAND_PRIX_16, GRAND_PRIX_QUALIFIER_16, type IndividualFormat } from "@/sports/speedway/sim/individual/format";

export function gpeResult(
  stored: StoredTournament,
  def: IndividualRules,
): { complete: boolean; standings: TournamentStanding[] } {
  const ranking = regularRanking(stored, def);
  const standings = ranking.map((row, i) => ({
    riderId: row.riderId,
    place: i + 1,
    startNumber: row.startNumber,
    stage: "regular" as const,
    regular: row.points,
    semifinal: 0,
    final: 0,
    total: row.points,
  }));
  return { complete: stored.heats.length >= GRAND_PRIX_QUALIFIER_16.heatsTotal, standings };
}

export function gpRoundResult(
  stored: StoredTournament,
  def: IndividualRules,
): { complete: boolean; standings: TournamentStanding[] } {
  const ranking = regularRanking(stored, def);
  const rankOf = new Map(ranking.map((row) => [row.riderId, row.rank]));
  const semifinalHeats = stored.heats.filter((heat) => heat.stage === "semifinal");
  const finalHeat = stored.heats.find((heat) => heat.stage === "final");
  const finalOrder = finalHeat
    ? [...finalHeat.riders].sort((a, b) => a.position - b.position).map((rider) => rider.riderId)
    : [];
  const semifinalIds = semifinalHeats.flatMap((heat) =>
    [...heat.riders].sort((a, b) => a.position - b.position).map((rider) => rider.riderId),
  );
  const semifinalSet = new Set(semifinalIds);
  const finalSet = new Set(finalOrder);
  const dropped = semifinalIds
    .filter((riderId) => !finalSet.has(riderId))
    .sort((a, b) => (rankOf.get(a) ?? 17) - (rankOf.get(b) ?? 17));
  const rest = ranking
    .map((row) => row.riderId)
    .filter((riderId) => !finalSet.has(riderId) && !semifinalSet.has(riderId));
  const order = finalHeat
    ? [...finalOrder, ...dropped, ...rest]
    : [...ranking.map((row) => row.riderId)];

  const standings = order.map((riderId, i) => {
    const row = ranking.find((item) => item.riderId === riderId)!;
    const heatPoints = def.scoring.heatPoints;
    const stage = finalSet.has(riderId)
      ? ("final" as const)
      : semifinalSet.has(riderId)
        ? ("semifinal" as const)
        : ("regular" as const);
    return {
      riderId,
      place: i + 1,
      startNumber: row.startNumber,
      stage,
      regular: stored.heats
        .filter((heat) => heat.stage === "regular")
        .flatMap((heat) => heat.riders)
        .filter((rider) => rider.riderId === riderId)
        .reduce((sum, rider) => sum + (heatPoints[rider.position - 1] ?? 0), 0),
      semifinal: 0,
      final: 0,
      total: 0,
    };
  });
  return { complete: stored.heats.length >= GRAND_PRIX_16.heatsTotal, standings };
}

export function grandPrixTournamentResult(
  stored: StoredTournament,
  def: IndividualRules,
  format: IndividualFormat,
) {
  return format.id === GRAND_PRIX_QUALIFIER_16.id
    ? gpeResult(stored, def)
    : gpRoundResult(stored, def);
}
