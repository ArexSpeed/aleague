import type { GrandPrixDefinition } from "@/sports/speedway/types/grand-prix";
import type { IndividualDivision } from "@/sports/speedway/types/individual";

/**
 * Records of the Grand Prix share the individual results table. The `individual-gp-` prefix keeps
 * them out of the league matches (`readSummaries` skips `individual-`) and apart from the country
 * cycles (`individual-country-`).
 */
export const GRAND_PRIX_PREFIX = "individual-gp-";

export const gpeId = (division: IndividualDivision) => `${GRAND_PRIX_PREFIX}gpe-${division}`;
export const gpRoundId = (division: IndividualDivision, round: number) =>
  `${GRAND_PRIX_PREFIX}${division}-r${round}`;
/** The frozen field of the season (16 riders). Not a tournament. */
export const gpFieldId = (division: IndividualDivision) => `${GRAND_PRIX_PREFIX}${division}-field`;

export type GrandPrixStage = "gpe" | "gp";

export type ParsedGrandPrixId = {
  stage: GrandPrixStage;
  division: IndividualDivision;
  /** 1..rounds for the GP, 1 for the GPE. */
  round: number;
};

const GPE_ID = /^individual-gp-gpe-(junior|open)$/;
const ROUND_ID = /^individual-gp-(junior|open)-r(\d+)$/;

export function parseGrandPrixId(id: string): ParsedGrandPrixId | null {
  const gpe = GPE_ID.exec(id);
  if (gpe) return { stage: "gpe", division: gpe[1] as IndividualDivision, round: 1 };
  const round = ROUND_ID.exec(id);
  if (round) {
    return { stage: "gp", division: round[1] as IndividualDivision, round: Number(round[2]) };
  }
  return null;
}

export type GrandPrixFixture = {
  id: string;
  stage: GrandPrixStage;
  division: IndividualDivision;
  /** 1..rounds, 1 for the GPE. */
  round: number;
  /** null for the GPE (no venue yet). */
  venueId: string | null;
};

/** GP rounds of the season in this division. */
export const roundsOf = (def: GrandPrixDefinition, division: IndividualDivision): number =>
  def.roundsByDivision[division] ?? def.rounds;

/** The GPE and every round of every division, generated from the definition. */
export function generateGrandPrixFixtures(def: GrandPrixDefinition): GrandPrixFixture[] {
  return def.divisions.flatMap((division) => [
    { id: gpeId(division), stage: "gpe" as const, division, round: 1, venueId: null },
    ...Array.from({ length: roundsOf(def, division) }, (_, i) => ({
      id: gpRoundId(division, i + 1),
      stage: "gp" as const,
      division,
      round: i + 1,
      venueId: def.venues[i]?.id ?? null,
    })),
  ]);
}
