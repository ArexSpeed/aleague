import type { GrandPrixSource } from "@/sports/speedway/types/grand-prix";

export type GrandPrixEntrant = {
  riderId: string;
  source: GrandPrixSource;
  /** Place in the GPE, only for `source: "gpe"`. */
  gpeRank: number | null;
};

export type QualifyInput = {
  /** Best of the previous season's GP table, best first. Empty in the first season. */
  previousTop: readonly string[];
  /** National champions (place 1 of every country cycle). */
  nationalChampions: readonly string[];
  /** The GPE table, best first. */
  gpeRanking: readonly string[];
  /** Riders of the field (16). */
  size: number;
};

/**
 * The field of a Grand Prix season: the previous season's best, the national champions, then the
 * GPE table from the top, skipping everybody who already has a place. So a rider with two ways in
 * (top 3 of last season and national champion) takes one place and the GPE gives one more (6th, 7th,
 * even 8th). The first season has no `previousTop`, so the GPE gives 8.
 * Order of the result: previous top, champions, GPE.
 */
export function qualifyGrandPrixRiders(input: QualifyInput): GrandPrixEntrant[] {
  const { previousTop, nationalChampions, gpeRanking, size } = input;
  const field: GrandPrixEntrant[] = [];
  const taken = new Set<string>();

  const add = (riderId: string, source: GrandPrixSource, gpeRank: number | null) => {
    if (taken.has(riderId)) return;
    taken.add(riderId);
    field.push({ riderId, source, gpeRank });
  };

  previousTop.forEach((riderId) => add(riderId, "previous-top", null));
  nationalChampions.forEach((riderId) => add(riderId, "national-champion", null));
  if (field.length > size) {
    throw new Error(`${field.length} riders qualify directly, the field has ${size} places`);
  }

  gpeRanking.forEach((riderId, i) => {
    if (field.length < size) add(riderId, "gpe", i + 1);
  });
  if (field.length < size) {
    throw new Error(`Only ${field.length} riders qualify, ${size} needed`);
  }
  return field;
}

export type GpQualifiedRider = GrandPrixEntrant;

export function qualifyGpRiders(input: {
  previousTop3?: readonly string[];
  previousTop?: readonly string[];
  nationalChampions: readonly string[];
  gpeRanking: readonly string[];
  size?: number;
}): GrandPrixEntrant[] {
  return qualifyGrandPrixRiders({
    previousTop: input.previousTop3 ?? input.previousTop ?? [],
    nationalChampions: input.nationalChampions,
    gpeRanking: input.gpeRanking,
    size: input.size ?? 16,
  });
}
