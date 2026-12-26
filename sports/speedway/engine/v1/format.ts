import type { Side } from "./types";

/**
 * One gate of a heat: a planned slot of the squad, or a rider nominated from the team's ranking
 * (0 = the higher ranked rider of the nominated pair, 1 = the lower ranked one).
 */
export type GateDef = { side: Side; slot: number } | { side: Side; nominated: 0 | 1 };

/** Gates 1-4 (tracks A-D). Helmets stay by gate, see HELMET_BY_GATE. */
export type HeatDef = readonly [GateDef, GateDef, GateDef, GateDef];

/** How the nominated pair of one heat is chosen. */
export type NominatedHeatDef = {
  /** The ranking counts the heats 1..rankAfter. */
  rankAfter: number;
  /** Ranks (1-based, inclusive) the pair is taken from. */
  ranks: readonly [number, number];
  /** "all": the pair is exactly these ranks. "best-overall": the two best by overall rating among them. */
  pick: "all" | "best-overall";
};

/** `league-overall`: club league (points, then overall rating). `nation-ranking`: Nation League (points, then places, then number). */
export type NominatedRule = "league-overall" | "nation-ranking";

/** Rules of changing riders. */
export type SubstitutionRules = {
  /**
   * Slot of the pure reserve, who never rides a regular heat (Nation League 7, club league 8).
   * Riders in slots 1..reserveSlot-1 are the regular ones and can be replaced or come in as tactical.
   */
  reserveSlot: number;
  /** The reserve may ride at most this many heats. */
  reserveMaxHeats: number;
  /**
   * Junior slots. A rider of such a slot can be replaced only by a rider of another junior slot:
   * as a tactical change by any of them, as a normal change only by the pure reserve.
   * Empty = the format has no junior slots.
   */
  juniorSlots: readonly number[];
  tactical: {
    /** The team must trail by at least this many points after the previous heat. */
    trailingBy: number;
    /** A rider can be the tactical substitute once per match. */
    oncePerRider: boolean;
  };
  /** A regular rider without a tactical ride: 4 regular heats + 1 nominated. */
  maxHeatsPerRider: number;
  /** A regular rider who rode as a tactical substitute. */
  maxHeatsPerRiderWithTactical: number;
  /** Multiplies the points of a tactical substitute in his own score. The team's match score stays 1x. */
  tacticalPointsMultiplier: number;
};

export type MatchFormat = {
  id: string;
  /** Riders per side in the match squad. */
  squadSize: number;
  /** Every heat of the match (regular and nominated), in order. */
  heats: readonly HeatDef[];
  nominated: {
    rule: NominatedRule;
    /** Heat number (1-based) -> how its pair is chosen. A heat without an entry is a regular heat. */
    heats: Readonly<Record<number, NominatedHeatDef>>;
  };
  /** Number printed on the shirt of a slot. A label for the UI, the engine only knows slots. */
  shirtNumber: (side: Side, slot: number) => number;
  /** null = the format does not validate substitutions, they are only saved (no format uses this now). */
  substitutions: SubstitutionRules | null;
  /** Slots (1-based) that can come in as a normal substitute. Club league: the juniors 6-8. Nation League: the reserve. */
  normalSubstituteSlots: readonly number[];
  /**
   * Slots (1-based) that can be replaced and that can come in as a tactical substitute.
   * Club league: 1-8 (a junior can be tactical, also for a junior). Nation League: 1-6, not the reserve.
   */
  tacticalSlots: readonly number[];
};

export const heatCount = (format: MatchFormat) => format.heats.length;

export const isNominatedHeat = (format: MatchFormat, number: number) =>
  format.nominated.heats[number] !== undefined;
