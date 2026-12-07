import { createRng, ENGINE_VERSION, rollWeather } from "@/sports/speedway/engine/v1";
import type { GrandPrixDefinition } from "@/sports/speedway/types/grand-prix";
import type { IndividualDivision, StoredTournament } from "@/sports/speedway/types/individual";
import { GRAND_PRIX_16 } from "../individual/format";
import { assignStartNumbers } from "../individual/tournament";
import type { GrandPrixStage } from "./ids";

/** Seed of the start-number draw: every stage, division and round has its own order. */
export const grandPrixSeed = (
  def: GrandPrixDefinition,
  stage: GrandPrixStage,
  division: IndividualDivision,
  round: number,
) => `${def.seed}-${stage}-${division}-r${round}`;

export type NewGrandPrixInput = {
  def: GrandPrixDefinition;
  stage: GrandPrixStage;
  division: IndividualDivision;
  /** 1..rounds, 1 for the GPE. */
  round: number;
  /** The riders of the round, in any order. */
  riderIds: readonly string[];
  /** Counter kept by the results table: a reset changes it, so the next run is a different tournament. */
  attempt: number;
  luck: number;
};

/** A round (or the GPE) that has not started: seed, weather and start numbers. Not saved. */
export function newStoredGrandPrix(input: NewGrandPrixInput): StoredTournament {
  const { def, stage, division, round, riderIds, attempt, luck } = input;
  if (riderIds.length !== GRAND_PRIX_16.riders || riderIds.length !== def.ridersPerRound) {
    throw new Error(`Expected ${def.ridersPerRound} riders, got ${riderIds.length}`);
  }
  if (new Set(riderIds).size !== riderIds.length) throw new Error("Duplicate rider");

  const base = grandPrixSeed(def, stage, division, round);
  const seed = attempt === 0 ? base : `${base}:${attempt}`;
  return {
    seed,
    engine: ENGINE_VERSION,
    luck,
    weather: rollWeather(createRng(`${seed}:weather`)),
    startOrder: assignStartNumbers(riderIds, seed),
    heats: [],
  };
}
