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
  /**
   * Whether a rider of `previousTop` may still ride this field. A junior who was too old this season
   * (age above JUNIOR_MAX_AGE) loses the place from last season's table and it goes to the GPE.
   * Default: everybody.
   */
  canRidePreviousTop?: (riderId: string) => boolean;
};

/**
 * The field of a Grand Prix season: the previous season's best, the national champions, then the
 * GPE table from the top, skipping everybody who already has a place. So a rider with two ways in
 * (top 3 of last season and national champion) takes one place and the GPE gives one more (6th, 7th,
 * even 8th). The first season has no `previousTop`, so the GPE gives 8.
 * A rider of `previousTop` who `canRidePreviousTop` rejects (a junior who grew out of the age limit)
 * is skipped the same way, so the next rider of the GPE table takes the place.
 * Order of the result: previous top, champions, GPE.
 */
export function qualifyGrandPrixRiders(input: QualifyInput): GrandPrixEntrant[] {
  const { previousTop, nationalChampions, gpeRanking, size, canRidePreviousTop } = input;
  const field: GrandPrixEntrant[] = [];
  const taken = new Set<string>();

  const add = (riderId: string, source: GrandPrixSource, gpeRank: number | null) => {
    if (taken.has(riderId)) return;
    taken.add(riderId);
    field.push({ riderId, source, gpeRank });
  };

  previousTop.forEach((riderId) => {
    if (canRidePreviousTop?.(riderId) ?? true) add(riderId, "previous-top", null);
  });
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
  canRidePreviousTop?: (riderId: string) => boolean;
}): GrandPrixEntrant[] {
  return qualifyGrandPrixRiders({
    previousTop: input.previousTop3 ?? input.previousTop ?? [],
    nationalChampions: input.nationalChampions,
    gpeRanking: input.gpeRanking,
    size: input.size ?? 16,
    ...(input.canRidePreviousTop ? { canRidePreviousTop: input.canRidePreviousTop } : {}),
  });
}
