import type { Conditions, EngineRider, Helmet, Substitution, SubstitutionKind } from "../types";
import type { EventFormat } from "./format";

/** A match of more than two teams. Same seed = same match. */
export type EventSetup = {
  seed: string;
  conditions: Conditions;
  /** How much luck there is, see DEFAULT_LUCK. */
  luck?: number;
  format: EventFormat;
  /** Riders per team in the order of the team index (format.teams of them), each squad index 0 = slot 1. */
  teams: EngineRider[][];
  /** heat number -> gate (1-4) -> rider who starts instead of the planned one. */
  substitutions?: Record<number, Record<number, Substitution>>;
};

export type EventStart = { team: number; slot: number; substitute?: Substitution };

export type EventHeatRider = {
  riderId: string;
  team: number;
  /** Slot inside the squad (for a substitute: the slot he replaced). */
  slot: number;
  gate: number;
  helmet: Helmet;
  /** Set when a substitute rode instead of the planned rider. */
  substitution?: SubstitutionKind;
  /** Empty and null for a heat whose result was set by hand. */
  laps: number[];
  time: number | null;
  position: number;
  points: number;
};

/** A heat that has been run (or set by hand). */
export type EventPlayedHeat = {
  number: number;
  /** Its riders or teams come from a ranking (fours 17-20, pairs 29-30). */
  nominated: boolean;
  source: "sim" | "set";
  /** Winner's time, null when set by hand. */
  time: number | null;
  /** Points of every team in this heat (index = team), teams that did not ride have 0. */
  teamPoints: number[];
  riders: EventHeatRider[];
};
