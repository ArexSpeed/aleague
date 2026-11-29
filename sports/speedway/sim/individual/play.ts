import {
  createRng,
  simulateHeat,
  type Conditions,
  type EngineRider,
} from "@/sports/speedway/engine/v1";
import type {
  IndividualDefinition,
  PlayedIndividualHeat,
  StoredTournament,
} from "@/sports/speedway/types/individual";
import { formatHeat, helmetOfGate, INDIVIDUAL_16, regularHeats, type HeatSource } from "./format";
import { qualify, rankRegular, type RegularRow } from "./tournament";

type Played = Pick<StoredTournament, "heats">;

/** The heat to ride next (heats are ridden in order), or null when the tournament is over. */
export const nextHeatNumber = (stored: Played): number | null =>
  stored.heats.length < INDIVIDUAL_16.heatsTotal ? stored.heats.length + 1 : null;

export const isTournamentFinished = (stored: Played) => nextHeatNumber(stored) === null;

/** All regular heats are ridden: the ranking is final and the semi-final can start. */
export const isRegularDone = (stored: Played) =>
  stored.heats.filter((heat) => heat.stage === "regular").length >= regularHeats().length;

/** Ranking of the regular round. A projection from the heats ridden so far until it is done. */
export const regularRanking = (stored: StoredTournament, def: IndividualDefinition): RegularRow[] =>
  rankRegular(stored.heats, stored.startOrder, def.scoring.heatPoints);

export type TournamentProgress = {
  regularDone: boolean;
  ranking: RegularRow[];
  /** Straight to the final. */
  direct: string[];
  /** Ride the semi-final. */
  semifinal: string[];
};

/** Ranking and promotion after the regular round (a projection before heat 20). */
export function tournamentProgress(
  stored: StoredTournament,
  def: IndividualDefinition,
): TournamentProgress {
  const ranking = regularRanking(stored, def);
  return { regularDone: isRegularDone(stored), ranking, ...qualify(ranking, def.stages) };
}

export type LineupEntry = {
  /** 1-4 = A-D. */
  gate: number;
  /** null = not known yet (the semi-final has not been ridden). */
  riderId: string | null;
  source: HeatSource;
};

/**
 * Who starts heat `number` on which gate. Heats 21-22 depend on the ridden heats: before they are
 * ridden this is a projection (ranking so far, semi-final not ridden = null).
 */
export function heatLineup(
  stored: StoredTournament,
  def: IndividualDefinition,
  number: number,
): LineupEntry[] {
  const heat = formatHeat(number);
  if (!heat) throw new Error(`Unknown heat ${number}`);

  const ranking = heat.stage === "regular" ? [] : regularRanking(stored, def);
  const semifinal = stored.heats.find((played) => played.stage === "semifinal");
  const placed = semifinal ? [...semifinal.riders].sort((a, b) => a.position - b.position) : [];

  return heat.gates.map((source, i) => ({
    gate: i + 1,
    source,
    riderId:
      source.kind === "start-number"
        ? (stored.startOrder[source.number - 1] ?? null)
        : source.kind === "regular-rank"
          ? (ranking[source.rank - 1]?.riderId ?? null)
          : (placed[source.place - 1]?.riderId ?? null),
  }));
}

type Finish = { gate: number; riderId: string; position: number; time: number | null };

function buildHeat(
  number: number,
  finishes: Finish[],
  source: PlayedIndividualHeat["source"],
): PlayedIndividualHeat {
  return {
    number,
    stage: formatHeat(number)!.stage,
    source,
    riders: finishes
      .map((finish) => ({
        riderId: finish.riderId,
        position: finish.position,
        gate: finish.gate,
        helmet: helmetOfGate(finish.gate)!,
        time: finish.time,
        points: INDIVIDUAL_16.heatPoints[finish.position - 1] ?? 0,
      }))
      .sort((a, b) => a.gate - b.gate),
  };
}

/** The riders of the next heat, or an error when somebody is not known yet. */
function nextLineup(stored: StoredTournament, def: IndividualDefinition) {
  const number = nextHeatNumber(stored);
  if (number === null) throw new Error("The tournament is finished");
  const lineup = heatLineup(stored, def, number);
  const ids = lineup.map((entry) => entry.riderId);
  if (ids.some((id) => id === null))
    throw new Error(`Heat ${number}: the riders are not known yet`);
  return { number, lineup: lineup as (LineupEntry & { riderId: string })[] };
}

const conditionsOf = (stored: StoredTournament): Conditions => ({
  ...INDIVIDUAL_16.conditions,
  weather: stored.weather,
});

/**
 * Runs the next heat. Every heat has its own random numbers: `individual-16:<seed>:<heat>`, so a
 * heat that is taken back and run again gives the same result.
 */
export function playNextIndividualHeat(
  stored: StoredTournament,
  def: IndividualDefinition,
  riderOf: (riderId: string) => EngineRider,
): PlayedIndividualHeat {
  const { number, lineup } = nextLineup(stored, def);
  const rng = createRng(`${INDIVIDUAL_16.id}:${stored.seed}:${number}`);
  const runs = simulateHeat(
    lineup.map((entry) => ({ rider: riderOf(entry.riderId), gate: entry.gate })),
    conditionsOf(stored),
    rng,
    stored.luck,
  );
  return buildHeat(
    number,
    runs.map((run) => ({
      gate: run.gate,
      riderId: run.riderId,
      position: run.position,
      time: run.time,
    })),
    "sim",
  );
}

/** Sets the next heat by hand: `positions[gate - 1]` is the finishing position (1-4) of that gate. */
export function setNextIndividualHeat(
  stored: StoredTournament,
  def: IndividualDefinition,
  positions: readonly number[],
): PlayedIndividualHeat {
  if (positions.length !== 4 || [1, 2, 3, 4].some((place) => !positions.includes(place))) {
    throw new Error("Positions must be 1, 2, 3 and 4, each once");
  }
  const { number, lineup } = nextLineup(stored, def);
  return buildHeat(
    number,
    lineup.map((entry) => ({
      gate: entry.gate,
      riderId: entry.riderId,
      position: positions[entry.gate - 1]!,
      time: null,
    })),
    "set",
  );
}

/** Rides every heat that is left (the semi-final and the final get their riders on the way). */
export function finishIndividualTournament(
  stored: StoredTournament,
  def: IndividualDefinition,
  riderOf: (riderId: string) => EngineRider,
): PlayedIndividualHeat[] {
  const current: StoredTournament = { ...stored, heats: [...stored.heats] };
  while (nextHeatNumber(current) !== null) {
    current.heats.push(playNextIndividualHeat(current, def, riderOf));
  }
  return current.heats;
}
