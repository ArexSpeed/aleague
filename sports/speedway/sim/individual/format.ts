import { HELMET_BY_GATE } from "@/sports/speedway/engine/v1";
import type { IndividualStage } from "@/sports/speedway/types/individual";

/**
 * Format `individual-16` as data (docs/match-format/individual-16.md): 16 riders, 20 regular heats
 * from a table, then the semi-final (heat 21) and the final (heat 22). Nothing here is a number in
 * code: counts are read from this object (`riders`, `heats.length`, `heatsTotal`).
 */

/** Where one rider of a heat comes from. */
export type HeatSource =
  /** The rider with this start number (1..riders). */
  | { kind: "start-number"; number: number }
  /** The rider on this place of the regular-round ranking (a projection until heat 20 is ridden). */
  | { kind: "regular-rank"; rank: number }
  /**
   * The rider on this place of the semi-final (a projection until it is ridden). `heat` names the
   * semi-final when a format has more than one (Grand Prix); without it there is only one.
   */
  | { kind: "semifinal-place"; place: number; heat?: number };

/** Four sources, one per gate A, B, C, D (red, blue, white, yellow). */
export type FormatHeat = {
  number: number;
  stage: IndividualStage;
  gates: readonly [HeatSource, HeatSource, HeatSource, HeatSource];
};

export const GATE_LABELS = ["A", "B", "C", "D"] as const;

/** The classic 20-heat table: start numbers on gates A-D. */
const REGULAR_TABLE: readonly (readonly [number, number, number, number])[] = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [2, 5, 9, 13],
  [6, 1, 10, 14],
  [15, 7, 3, 11],
  [4, 8, 12, 16],
  [16, 11, 2, 6],
  [12, 15, 1, 5],
  [14, 9, 8, 3],
  [10, 13, 4, 7],
  [7, 12, 14, 2],
  [8, 1, 11, 13],
  [3, 16, 5, 10],
  [15, 4, 6, 9],
  [2, 8, 10, 15],
  [9, 7, 16, 1],
  [12, 3, 13, 6],
  [11, 5, 14, 4],
];

const byNumber = (number: number): HeatSource => ({ kind: "start-number", number });
const byRank = (rank: number): HeatSource => ({ kind: "regular-rank", rank });
const bySemifinal = (place: number): HeatSource => ({ kind: "semifinal-place", place });
const bySemifinalOf = (heat: number, place: number): HeatSource => ({
  kind: "semifinal-place",
  place,
  heat,
});

export const REGULAR_HEATS: FormatHeat[] = REGULAR_TABLE.map(([a, b, c, d], i) => ({
  number: i + 1,
  stage: "regular",
  gates: [byNumber(a), byNumber(b), byNumber(c), byNumber(d)],
}));

/** Heat 21 = places 3-6 of the regular round, gates in the order of the places (A, B, C, D). */
const SEMIFINAL: FormatHeat = {
  number: REGULAR_HEATS.length + 1,
  stage: "semifinal",
  gates: [byRank(3), byRank(4), byRank(5), byRank(6)],
};

/** Heat 22 = places 1-2 of the regular round, then the two best of the semi-final, in that order. */
const FINAL: FormatHeat = {
  number: REGULAR_HEATS.length + 2,
  stage: "final",
  gates: [byRank(1), byRank(2), bySemifinal(1), bySemifinal(2)],
};

const HEATS: readonly FormatHeat[] = [...REGULAR_HEATS, SEMIFINAL, FINAL];

export const INDIVIDUAL_16 = {
  id: "individual-16",
  /** Riders of a tournament; start numbers are 1..riders. */
  riders: 16,
  /** Helmet colour follows the gate: A red, B blue, C white, D yellow. */
  helmetByGate: HELMET_BY_GATE,
  /** Points for places 1-4 in every heat. */
  conditions: { trackLength: 380, surface: "medium" } as const,
  heatPoints: [3, 2, 1, 0] as const,
  /** Which stages add to the tournament points. */
  countInTournament: { regular: true, semifinal: false, final: true } as const,
  /**
   * Order of the regular-round ranking, as implemented by `rankRegular`: points, more 1st, 2nd and
   * 3rd places, then the lower start number. TODO: confirm (exclusions, run-off for ties).
   */
  regularTieBreak: ["points", "firsts", "seconds", "thirds", "start-number"] as const,
  heats: HEATS,
  heatsTotal: HEATS.length,
} as const;

/** Everything the engine needs to know about a format (see INDIVIDUAL_16, GRAND_PRIX_16, ...). */
export type IndividualFormat = Omit<typeof INDIVIDUAL_16, "id" | "heats"> & {
  id: string;
  heats: readonly FormatHeat[];
};

export const regularHeats = (format: IndividualFormat = INDIVIDUAL_16) =>
  format.heats.filter((heat) => heat.stage === "regular");

/** The format's heat by number (1..heatsTotal). */
export const formatHeat = (
  number: number,
  format: IndividualFormat = INDIVIDUAL_16,
): FormatHeat | undefined => format.heats.find((heat) => heat.number === number);

/** Helmet of a gate 1-4. */
export const helmetOfGate = (gate: number) => INDIVIDUAL_16.helmetByGate[gate - 1];

// --- Grand Prix (docs/competitions/grand-prix.md) ---------------------------------------------

const GP_REGULAR_COUNT = REGULAR_HEATS.length;

const grandPrixSemifinal = (index: number, ranks: readonly [number, number, number, number]) =>
  ({
    number: GP_REGULAR_COUNT + index,
    stage: "semifinal",
    gates: [byRank(ranks[0]), byRank(ranks[1]), byRank(ranks[2]), byRank(ranks[3])],
  }) satisfies FormatHeat;

const GP_SEMIFINAL_1 = grandPrixSemifinal(1, [1, 4, 5, 8]);
const GP_SEMIFINAL_2 = grandPrixSemifinal(2, [2, 3, 6, 7]);

const GP_FINAL: FormatHeat = {
  number: GP_REGULAR_COUNT + 3,
  stage: "final",
  gates: [
    bySemifinalOf(GP_SEMIFINAL_1.number, 1),
    bySemifinalOf(GP_SEMIFINAL_2.number, 1),
    bySemifinalOf(GP_SEMIFINAL_1.number, 2),
    bySemifinalOf(GP_SEMIFINAL_2.number, 2),
  ],
};

const GP_HEATS: readonly FormatHeat[] = [
  ...REGULAR_HEATS,
  GP_SEMIFINAL_1,
  GP_SEMIFINAL_2,
  GP_FINAL,
];

const SHARED = {
  riders: INDIVIDUAL_16.riders,
  helmetByGate: INDIVIDUAL_16.helmetByGate,
  conditions: INDIVIDUAL_16.conditions,
  heatPoints: INDIVIDUAL_16.heatPoints,
  countInTournament: INDIVIDUAL_16.countInTournament,
  regularTieBreak: INDIVIDUAL_16.regularTieBreak,
} as const;

export const GRAND_PRIX_16: IndividualFormat = {
  ...SHARED,
  id: "grand-prix-16",
  heats: GP_HEATS,
  heatsTotal: GP_HEATS.length,
};

export const GRAND_PRIX_QUALIFIER_16: IndividualFormat = {
  ...SHARED,
  id: "grand-prix-qualifier-16",
  heats: REGULAR_HEATS,
  heatsTotal: REGULAR_HEATS.length,
};
