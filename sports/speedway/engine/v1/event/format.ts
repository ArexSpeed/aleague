import type { Helmet } from "../types";

/**
 * Formats of matches with more than two teams (Nation Fours and Pairs; later club Fours, Pairs, Regio).
 * Plain data, like MatchFormat: no zod, no React, no imports from the app. The two-sided formats in
 * ../format.ts are not touched.
 */

/**
 * One gate of a heat.
 * - `{ team, slot }`: the planned rider of a team (team index from 0, slot from 1).
 * - `{ team, rank }`: the rider who stands at `rank` inside the team (1 = best) after `rankAfter` heats.
 * - `{ place, slot }`: a rider of the team that stands at `place` in the team table after `rankAfter` heats.
 */
export type EventGate =
  { team: number; slot: number } | { team: number; rank: number } | { place: number; slot: number };

export type EventHeatDef = {
  /** Gates 1-4 = tracks A-D. */
  gates: readonly [EventGate, EventGate, EventGate, EventGate];
  /** Set when a gate depends on a ranking: the ranking counts heats 1..rankAfter. */
  rankAfter?: number;
};

export type EventSubstitutionRules = {
  /** The reserve may ride at most this many heats. */
  reserveMaxHeats: number;
  /** null = no tactical substitution. */
  tactical: null | {
    /** The team must trail the leader by at least this many points after the previous heat. */
    trailingBy: number;
    /** First heat in which it is allowed. */
    fromHeat: number;
    /** A rider can be the tactical substitute once per match. */
    oncePerRider: boolean;
  };
  /** A starter without a tactical ride. */
  maxHeatsPerRider: number;
  /** A starter who rode as a tactical substitute. */
  maxHeatsPerRiderWithTactical: number;
  /** Multiplies the points of a tactical substitute in his own score. The team's score stays 1x. */
  tacticalPointsMultiplier: number;
};

export type EventFormat = {
  id: string;
  /** Teams in the match (fours: 4 nations, pairs: 8 pairs). */
  teams: number;
  /** Riders of a team who ride the planned heats. The reserve is slot `startersPerTeam + 1`. */
  startersPerTeam: number;
  /** Every heat, in order. */
  heats: readonly EventHeatDef[];
  /** What decides the colour of the helmet: the gate (pairs) or the team (fours). */
  helmets: "gate" | "team";
  /** Points for places 1-4 in a heat. Not riding a heat to the end = 0. */
  pointsByPosition: readonly [number, number, number, number];
  /** Heats that count for the team table, 1..tableHeats. The rest are extra heats decided by that table. */
  tableHeats: number;
  /**
   * How teams with equal points are ordered.
   * - "leaders-heat" (fours): more 3s, 2s, 1s, then fewer 0s and exclusions of the team's riders, then the
   *   position of the team's rider in the last heat, then the team letter.
   * - "direct-meetings" (pairs): points in the heats between the tied pairs, then more 1st, 2nd and 3rd
   *   places, then the lower pair number.
   *  - "direct-heats" (Regio): points in the heats between the tied teams, repeated for those still level, then
   *   more 1st places, then the lower team index.
   */
  tieBreak: "leaders-heat" | "direct-meetings" | "direct-heats";
  substitutions: EventSubstitutionRules;
};

/** Helmets by gate (pairs): A red, B white, C blue, D yellow. */
export const EVENT_HELMET_BY_GATE: readonly Helmet[] = ["red", "white", "blue", "yellow"];

/** Helmets by team (fours): team A red, B blue, C white, D yellow. */
export const EVENT_HELMET_BY_TEAM: readonly Helmet[] = ["red", "blue", "white", "yellow"];

/** Helmet of a rider: by team when the format says so (and the team is known), otherwise by gate (1-4). */
export const eventHelmet = (format: EventFormat, gate: number, team?: number): Helmet =>
  format.helmets === "team" && team !== undefined
    ? EVENT_HELMET_BY_TEAM[team]!
    : EVENT_HELMET_BY_GATE[gate - 1]!;

export const eventHeatCount = (format: EventFormat) => format.heats.length;

/** Riders in the squad of one team: the starters and one reserve. */
export const eventSquadSize = (format: EventFormat) => format.startersPerTeam + 1;

/** Slot of the reserve. */
export const eventReserveSlot = (format: EventFormat) => format.startersPerTeam + 1;

/**
 * Number on the shirt: starters are numbered team by team (1..teams x starters), the reserves follow
 * (fours 17-20, pairs 17-24).
 */
export function eventShirtNumber(format: EventFormat, team: number, slot: number): number {
  return slot === eventReserveSlot(format)
    ? format.teams * format.startersPerTeam + team + 1
    : format.startersPerTeam * team + slot;
}

/** Team and slot of a shirt number (the inverse of eventShirtNumber). */
export function eventSeatOfShirt(
  format: EventFormat,
  shirt: number,
): { team: number; slot: number } {
  const starters = format.teams * format.startersPerTeam;
  if (shirt > starters) return { team: shirt - starters - 1, slot: eventReserveSlot(format) };
  return {
    team: Math.floor((shirt - 1) / format.startersPerTeam),
    slot: ((shirt - 1) % format.startersPerTeam) + 1,
  };
}
