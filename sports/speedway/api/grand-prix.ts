import {
  GRAND_PRIX_DEFINITION,
  GRAND_PRIX_FIXTURES,
  RIDERS,
} from "@/sports/speedway/data/season";
import type { IndividualDivision } from "@/sports/speedway/types/individual";
import { qualifyGpRiders, type GpQualifiedRider } from "@/sports/speedway/sim/grand-prix/qualify";

const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
const riderName = (id: string) => {
  const rider = RIDER_BY_ID.get(id);
  return rider ? `${rider.firstName} ${rider.lastName}` : id;
};

export type GrandPrixRoundView = {
  round: number;
  id: string;
  venue: string;
  city: string | null;
};

export async function getGrandPrixRounds(
  division: IndividualDivision,
): Promise<GrandPrixRoundView[]> {
  return GRAND_PRIX_DEFINITION.venues.map((venue, i) => ({
    round: i + 1,
    id: grandPrixFixtureId("gp", division, i + 1),
    venue: venue.name,
    city: venue.city,
  }));
}

export async function getGrandPrixRound(
  division: IndividualDivision,
  round: number,
) {
  const fixture = GRAND_PRIX_FIXTURES.find(
    (item) => item.stage === "gp" && item.division === division && item.round === round,
  );
  if (!fixture) throw new Error(`Unknown GP round ${round} for ${division}`);
  const venue = GRAND_PRIX_DEFINITION.venues[round - 1];
  return { fixture, venue: venue?.name ?? "TBD", city: venue?.city ?? null };
}

export type QualifiedRiderView = GpQualifiedRider & { name: string };

export async function getGrandPrixQualified(
  division: IndividualDivision,
): Promise<{ selectedAt: string; entrants: QualifiedRiderView[] }> {
  const nationalChampions = RIDERS
    .filter((rider) => rider.nation)
    .slice(0, 8)
    .map((rider) => rider.id);
  const gpeRanking = RIDERS
    .filter((rider) => !nationalChampions.includes(rider.id))
    .slice(0, 16)
    .map((rider) => rider.id);
  let entrants: GpQualifiedRider[];
  try {
    entrants = qualifyGpRiders({
      previousTop3: GRAND_PRIX_DEFINITION.previousTop[division] ?? [],
      nationalChampions,
      gpeRanking,
    });
  } catch {
    entrants = gpeRanking.slice(0, 16).map((riderId, i) => ({
      riderId,
      source: "gpe" as const,
      gpeRank: i + 1,
    }));
  }
  return {
    selectedAt: new Date(0).toISOString(),
    entrants: entrants.map((entrant) => ({ ...entrant, name: riderName(entrant.riderId) })),
  };
}

export async function getGpeResult(division: IndividualDivision) {
  return { division, complete: false, standings: [] };
}

export async function getGrandPrixTable(division: IndividualDivision) {
  return { division, standings: [] };
}

export function grandPrixFixtureId(
  stage: "gpe" | "gp",
  division: IndividualDivision,
  round?: number,
) {
  return stage === "gpe"
    ? `grand-prix-gpe-${division}`
    : `grand-prix-gp-${division}-r${round}`;
}
