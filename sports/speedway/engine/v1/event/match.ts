import { simulateHeat } from "../heat";
import { ENGINE_VERSION } from "../match";
import { createRng } from "../rng";
import type { EngineRider } from "../types";
import { classifyEvent, rankEventTeam } from "./classify";
import { eventHelmet } from "./format";
import type { EventHeatRider, EventPlayedHeat, EventSetup, EventStart } from "./types";

/** Who actually rides: the substitute if there is one, otherwise the planned slot. */
export const eventRiderOf = (setup: EventSetup, start: EventStart): EngineRider =>
  start.substitute?.rider ?? setup.teams[start.team]![start.slot - 1]!;

function assertSetup(setup: EventSetup) {
  const { format, teams } = setup;
  if (teams.length !== format.teams) {
    throw new Error(`${format.id} needs ${format.teams} teams, got ${teams.length}`);
  }
  const size = format.startersPerTeam + 1;
  teams.forEach((squad, team) => {
    if (squad.length < size) throw new Error(`${format.id}: team ${team} needs ${size} riders`);
  });
}

/**
 * Who starts heat `number`. Nominated heats depend on the played heats; before they are played this is a
 * projection from the heats played so far. Substitutions of that heat are applied by gate.
 */
export function eventStarts(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  number: number,
): EventStart[] {
  assertSetup(setup);
  const { format } = setup;
  const def = format.heats[number - 1];
  if (!def) throw new Error(`Heat ${number} is not in format ${format.id}`);

  const ranked = def.rankAfter === undefined ? [] : played.slice(0, def.rankAfter);
  // The table is the same for every "place" gate of the heat.
  let table: ReturnType<typeof classifyEvent> | undefined;

  const starts = def.gates.map((gate): EventStart => {
    if ("place" in gate) {
      table ??= classifyEvent(format, ranked);
      return { team: table[gate.place - 1]!.team, slot: gate.slot };
    }
    if ("rank" in gate) {
      const slots = rankEventTeam(format, ranked, gate.team, setup.teams[gate.team]!);
      return { team: gate.team, slot: slots[gate.rank - 1]! };
    }
    return { team: gate.team, slot: gate.slot };
  });

  const subs = setup.substitutions?.[number];
  if (!subs) return starts;
  return starts.map((s, i) => (subs[i + 1] ? { ...s, substitute: subs[i + 1] } : s));
}

type Finish = { gate: number; position: number; time: number | null; laps: number[] };

function buildHeat(
  setup: EventSetup,
  starts: EventStart[],
  number: number,
  finishes: Finish[],
  source: "sim" | "set",
): EventPlayedHeat {
  const { format } = setup;
  const riders = finishes
    .map((f): EventHeatRider => {
      const start = starts[f.gate - 1]!;
      return {
        riderId: eventRiderOf(setup, start).id,
        team: start.team,
        slot: start.slot,
        gate: f.gate,
        helmet: eventHelmet(format, f.gate, start.team),
        substitution: start.substitute?.kind,
        laps: f.laps,
        time: f.time,
        position: f.position,
        points: format.pointsByPosition[f.position - 1]!,
      };
    })
    .sort((a, b) => a.gate - b.gate);

  const teamPoints = Array.from({ length: format.teams }, () => 0);
  for (const r of riders) teamPoints[r.team]! += r.points;

  return {
    number,
    nominated: format.heats[number - 1]!.rankAfter !== undefined,
    source,
    time: riders.find((r) => r.position === 1)!.time,
    teamPoints,
    riders,
  };
}

/** Runs the next heat (`played.length + 1`). Every heat has its own random numbers. */
export function playEventHeat(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
): EventPlayedHeat {
  const number = played.length + 1;
  if (number > setup.format.heats.length) throw new Error("The match is over");

  const starts = eventStarts(setup, played, number);
  const rng = createRng(`${ENGINE_VERSION}:event:${setup.seed}:${number}`);
  const runs = simulateHeat(
    starts.map((s, i) => ({ rider: eventRiderOf(setup, s), gate: i + 1 })),
    setup.conditions,
    rng,
    setup.luck,
  );
  return buildHeat(setup, starts, number, runs, "sim");
}

/** Sets the next heat by hand: `positions[gate - 1]` is the finishing position (1-4) of that gate. */
export function setEventHeat(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  positions: number[],
): EventPlayedHeat {
  const number = played.length + 1;
  if (number > setup.format.heats.length) throw new Error("The match is over");
  if (positions.length !== 4 || [1, 2, 3, 4].some((p) => !positions.includes(p))) {
    throw new Error("Positions must be 1, 2, 3 and 4, each once");
  }
  const starts = eventStarts(setup, played, number);
  return buildHeat(
    setup,
    starts,
    number,
    positions.map((position, i) => ({ gate: i + 1, position, time: null, laps: [] })),
    "set",
  );
}

/** Plays all the heats that are left. */
export function finishEvent(
  setup: EventSetup,
  played: readonly EventPlayedHeat[] = [],
): EventPlayedHeat[] {
  const heats = [...played];
  while (heats.length < setup.format.heats.length) heats.push(playEventHeat(setup, heats));
  return heats;
}

/** Points of every team in all the heats played (index = team), extra heats included. */
export const eventTotals = (setup: EventSetup, heats: readonly EventPlayedHeat[]): number[] =>
  Array.from({ length: setup.format.teams }, (_, team) =>
    heats.reduce((sum, heat) => sum + heat.teamPoints[team]!, 0),
  );
