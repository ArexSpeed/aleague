import { heatCount, isNominatedHeat, type MatchFormat, type NominatedHeatDef } from "./format";
import { CLASSIC_15 } from "./formats";
import { simulateHeat } from "./heat";
import { rankTeam } from "./nominated";
import { createRng } from "./rng";
import { overall } from "./squad";
import type {
  Conditions,
  EngineRider,
  Helmet,
  Side,
  Substitution,
  SubstitutionKind,
} from "./types";

export const ENGINE_VERSION = "v1.1";
/** Heats of the classic (club league) format, kept for compatibility. Other formats: `heatCount(format)`. */
export const MATCH_HEATS = heatCount(CLASSIC_15);
export const POINTS_BY_POSITION = [3, 2, 1, 0];

/** Helmets stay by gate (1-4 = tracks A-D). Which side rides a gate is decided by the heat of the format. */
export const HELMET_BY_GATE: Helmet[] = ["red", "blue", "white", "yellow"];

export function helmetsOf(sides: readonly Side[]): Helmet[] {
  const byGate: Record<Side, Helmet[]> = { home: ["red", "blue"], away: ["white", "yellow"] };
  const next = { home: 0, away: 0 };
  return sides.map((side) => byGate[side][next[side]++]!);
}

export type MatchSetup = {
  /** Same seed = same match. */
  seed: string;
  conditions: Conditions;
  /** How much luck there is, see DEFAULT_LUCK. */
  luck?: number;
  /** Riders per side (format.squadSize), index 0 = slot 1. */
  home: EngineRider[];
  away: EngineRider[];
  /** Match format. Missing = the classic (club league) format. */
  format?: MatchFormat;
  /** heat number -> gate (1-4) -> rider who starts instead of the planned one. */
  substitutions?: Record<number, Record<number, Substitution>>;
};

export type Start = { side: Side; slot: number; substitute?: Substitution };

export const formatOf = (setup: MatchSetup): MatchFormat => setup.format ?? CLASSIC_15;

export type HeatRiderResult = {
  riderId: string;
  side: Side;
  /** Slot 1-8 inside the squad (for a substitute: the slot he replaced). */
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
  /** Second place in a 5:1 heat. Shown as "2+", it does not change the match score. */
  bonus: boolean;
};

/** A heat that has been run (or set by hand). Running totals are added by `withTotals`. */
export type PlayedHeat = {
  number: number;
  nominated: boolean;
  source: "sim" | "set";
  /** Winner's time, null when set by hand. */
  time: number | null;
  homePoints: number;
  awayPoints: number;
  riders: HeatRiderResult[];
};

export type HeatResult = PlayedHeat & { homeTotal: number; awayTotal: number };

export function withTotals(heats: PlayedHeat[]): HeatResult[] {
  let homeTotal = 0;
  let awayTotal = 0;
  return heats.map((heat) => {
    homeTotal += heat.homePoints;
    awayTotal += heat.awayPoints;
    return { ...heat, homeTotal, awayTotal };
  });
}

export const matchScore = (heats: PlayedHeat[]) => ({
  home: heats.reduce((sum, h) => sum + h.homePoints, 0),
  away: heats.reduce((sum, h) => sum + h.awayPoints, 0),
});

/** Who actually rides: the substitute if there is one, otherwise the planned slot. */
export const riderOf = (setup: MatchSetup, start: Start): EngineRider =>
  start.substitute?.rider ?? (start.side === "home" ? setup.home : setup.away)[start.slot - 1]!;

/**
 * Slots 1-8 of a side ranked by match points so far, then by overall.
 * Points are counted by rider id, so a substitute's points never go to the rider he replaced.
 */
function ranking(heats: PlayedHeat[], side: Side, squad: EngineRider[]): number[] {
  const points = new Map<string, number>();
  for (const heat of heats) {
    for (const r of heat.riders) {
      if (r.side === side) points.set(r.riderId, (points.get(r.riderId) ?? 0) + r.points);
    }
  }
  return squad
    .map((_, i) => i + 1)
    .sort(
      (a, b) =>
        (points.get(squad[b - 1]!.id) ?? 0) - (points.get(squad[a - 1]!.id) ?? 0) ||
        overall(squad[b - 1]!) - overall(squad[a - 1]!),
    );
}

/** A rider who already rode this many heats (not counting a tactical one) cannot be nominated. */
function spent(format: MatchFormat, heats: PlayedHeat[], riderId: string): boolean {
  const limit = format.substitutions?.maxHeatsPerRider;
  if (limit === undefined) return false;
  const rides = heats.filter((heat) =>
    heat.riders.some((r) => r.riderId === riderId && r.substitution !== "tactic"),
  );
  return rides.length >= limit;
}

/** The nominated pair of a side: slots in rank order (0 = higher ranked), see NominatedHeatDef. */
function nominatedPair(
  format: MatchFormat,
  def: NominatedHeatDef,
  played: PlayedHeat[],
  side: Side,
  squad: EngineRider[],
): [number, number] {
  const heats = played.slice(0, def.rankAfter);
  const rank =
    format.nominated.rule === "nation-ranking"
      ? rankTeam(heats, side, squad)
      : ranking(heats, side, squad).filter((slot) => !spent(format, heats, squad[slot - 1]!.id));
  const pool = rank.slice(def.ranks[0] - 1, def.ranks[1]);
  if (def.pick === "best-overall")
    pool.sort((a, b) => overall(squad[b - 1]!) - overall(squad[a - 1]!));
  return [pool[0]!, pool[1]!];
}

/**
 * Who starts heat `number` of the match's format. Nominated heats depend on the played heats; before they
 * are played this is a projection from the heats played so far. Substitutions of that heat are applied by gate.
 */
export function heatStarts(setup: MatchSetup, played: PlayedHeat[], number: number): Start[] {
  const format = formatOf(setup);
  const def = format.heats[number - 1];
  if (!def) throw new Error(`Heat ${number} is not in format ${format.id}`);

  const nominatedDef = format.nominated.heats[number];
  const pairs = nominatedDef && {
    home: nominatedPair(format, nominatedDef, played, "home", setup.home),
    away: nominatedPair(format, nominatedDef, played, "away", setup.away),
  };

  const starts = def.map((gate): Start => {
    if ("slot" in gate) return { side: gate.side, slot: gate.slot };
    return { side: gate.side, slot: pairs![gate.side][gate.nominated] };
  });

  const subs = setup.substitutions?.[number];
  if (!subs) return starts;
  return starts.map((s, i) => (subs[i + 1] ? { ...s, substitute: subs[i + 1] } : s));
}

type Finish = { gate: number; position: number; time: number | null; laps: number[] };

function buildHeat(
  starts: Start[],
  setup: MatchSetup,
  number: number,
  finishes: Finish[],
  source: "sim" | "set",
): PlayedHeat {
  const helmets = helmetsOf(starts.map((s) => s.side));
  const riders = finishes
    .map((f): HeatRiderResult => {
      const start = starts[f.gate - 1]!;
      return {
        riderId: riderOf(setup, start).id,
        side: start.side,
        slot: start.slot,
        gate: f.gate,
        helmet: helmets[f.gate - 1]!,
        substitution: start.substitute?.kind,
        laps: f.laps,
        time: f.time,
        position: f.position,
        points: POINTS_BY_POSITION[f.position - 1]!,
        bonus: false,
      };
    })
    .sort((a, b) => a.gate - b.gate);

  const sum = (side: Side) =>
    riders.filter((r) => r.side === side).reduce((a, r) => a + r.points, 0);
  const homePoints = sum("home");
  const awayPoints = sum("away");

  // 5:1 = a 1-2 finish: the rider in second place gets the bonus.
  const winner: Side | null = homePoints === 5 ? "home" : awayPoints === 5 ? "away" : null;
  for (const r of riders) if (winner === r.side && r.position === 2) r.bonus = true;

  return {
    number,
    nominated: isNominatedHeat(formatOf(setup), number),
    source,
    time: riders.find((r) => r.position === 1)!.time,
    homePoints,
    awayPoints,
    riders,
  };
}

/** Runs the next heat (`played.length + 1`). Every heat has its own random numbers. */
export function playNextHeat(setup: MatchSetup, played: PlayedHeat[]): PlayedHeat {
  const number = played.length + 1;
  if (number > heatCount(formatOf(setup))) throw new Error("The match is over");

  const starts = heatStarts(setup, played, number);
  const rng = createRng(`${ENGINE_VERSION}:${setup.seed}:${number}`);
  const runs = simulateHeat(
    starts.map((s, i) => ({ rider: riderOf(setup, s), gate: i + 1 })),
    setup.conditions,
    rng,
    setup.luck,
  );
  return buildHeat(starts, setup, number, runs, "sim");
}

/** Sets the next heat by hand: `positions[gate - 1]` is the finishing position (1-4) of that gate. */
export function setNextHeat(
  setup: MatchSetup,
  played: PlayedHeat[],
  positions: number[],
): PlayedHeat {
  const number = played.length + 1;
  if (number > heatCount(formatOf(setup))) throw new Error("The match is over");
  if (positions.length !== 4 || [1, 2, 3, 4].some((p) => !positions.includes(p))) {
    throw new Error("Positions must be 1, 2, 3 and 4, each once");
  }
  const starts = heatStarts(setup, played, number);
  return buildHeat(
    starts,
    setup,
    number,
    positions.map((position, i) => ({ gate: i + 1, position, time: null, laps: [] })),
    "set",
  );
}

/** Plays all the heats that are left. */
export function finishMatch(setup: MatchSetup, played: PlayedHeat[] = []): PlayedHeat[] {
  const heats = [...played];
  const total = heatCount(formatOf(setup));
  while (heats.length < total) heats.push(playNextHeat(setup, heats));
  return heats;
}

export const simulateMatch = (setup: MatchSetup): HeatResult[] => withTotals(finishMatch(setup));
