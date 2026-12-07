import type { GrandPrixSource } from "@/sports/speedway/types/grand-prix";

export type GpQualificationInput = {
  previousTop3?: readonly string[];
  previousTop?: readonly string[];
  nationalChampions: readonly string[];
  gpeRanking: readonly string[];
};

export type GpQualifiedRider = {
  riderId: string;
  source: GrandPrixSource;
  gpeRank: number | null;
};

export function qualifyGpRiders({
  previousTop3,
  previousTop,
  nationalChampions,
  gpeRanking,
}: GpQualificationInput): GpQualifiedRider[] {
  const result = new Map<string, GpQualifiedRider>();

  for (const riderId of previousTop3 ?? previousTop ?? []) {
    if (riderId && !result.has(riderId)) {
      result.set(riderId, { riderId, source: "previous-top", gpeRank: null });
    }
  }
  for (const riderId of nationalChampions) {
    if (riderId && !result.has(riderId)) {
      result.set(riderId, { riderId, source: "national-champion", gpeRank: null });
    }
  }
  for (let i = 0; i < gpeRanking.length && result.size < 16; i++) {
    const riderId = gpeRanking[i];
    if (!riderId || result.has(riderId)) continue;
    result.set(riderId, { riderId, source: "gpe", gpeRank: i + 1 });
  }

  if (result.size !== 16) {
    throw new Error(`Cannot qualify 16 unique GP riders: only ${result.size} available`);
  }
  return [...result.values()];
}
