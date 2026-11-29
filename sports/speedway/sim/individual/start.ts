import { createRng, ENGINE_VERSION, rollWeather } from "@/sports/speedway/engine/v1";
import type {
  IndividualDefinition,
  IndividualDivision,
  StoredTournament,
} from "@/sports/speedway/types/individual";
import { INDIVIDUAL_16 } from "./format";
import { assignStartNumbers, startNumberSeed } from "./tournament";

export type NewTournamentInput = {
  def: IndividualDefinition;
  country: string;
  division: IndividualDivision;
  /** 1..def.tournaments */
  tournament: number;
  /** The cycle's riders, in any order. */
  riderIds: readonly string[];
  /** Counter kept by the results table: a reset changes it, so the next run is a different tournament. */
  attempt: number;
  luck: number;
};

/**
 * A tournament that has not started: seed, weather and start numbers are fixed here. Not saved.
 * `startOrder[n - 1]` is the rider with start number n. Heats are simulated later with the seed
 * `individual-16:<seed>:<heat>`.
 */
export function newStoredTournament(input: NewTournamentInput): StoredTournament {
  const { def, country, division, tournament, riderIds, attempt, luck } = input;
  if (riderIds.length !== INDIVIDUAL_16.riders) {
    throw new Error(`Expected ${INDIVIDUAL_16.riders} riders, got ${riderIds.length}`);
  }
  if (new Set(riderIds).size !== riderIds.length) throw new Error("Duplicate rider");

  const base = startNumberSeed(def, country, division, tournament);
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
