import type { EngineRider, Substitution, SubstitutionKind } from "../types";
import { eventReserveSlot } from "./format";
import { eventRiderOf, eventStarts, eventTotals } from "./match";
import type { EventPlayedHeat, EventSetup, EventStart } from "./types";

/**
 * Substitutions in a match of more than two teams (rules: EventFormat.substitutions).
 * - Normal: the reserve of the team rides instead of a starter, any heat that has not been ridden
 *   (a nominated heat only when it is the next one, because its riders depend on the ranking).
 * - Tactical (fours): another starter of the team rides instead, only in the next heat, from `fromHeat`,
 *   when the team trails the leader by at least `trailingBy` points, once per rider.
 * Pure: no I/O, never throws on a broken rule, it returns `{ ok: false, error }`.
 */

export type EventSubstitutionCheck = { ok: true } | { ok: false; error: string };

const fail = (error: string): EventSubstitutionCheck => ({ ok: false, error });

/** The setup with the substitution of one gate replaced (null = removed). */
export function withEventSubstitution(
  setup: EventSetup,
  heat: number,
  gate: number,
  substitution: Substitution | null,
): EventSetup {
  const byGate: Record<number, Substitution> = { ...(setup.substitutions?.[heat] ?? {}) };
  if (substitution) byGate[gate] = substitution;
  else delete byGate[gate];
  return { ...setup, substitutions: { ...setup.substitutions, [heat]: byGate } };
}

/** Rider ids who ride (or are planned to ride) heat `number`: the result if it was ridden, otherwise the projection. */
const ridersOf = (
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  number: number,
): string[] =>
  number <= played.length
    ? played[number - 1]!.riders.map((r) => r.riderId)
    : eventStarts(setup, played, number).map((s) => eventRiderOf(setup, s).id);

/** Rode, or is planned to ride, as a tactical substitute. */
export function isEventTactical(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  riderId: string,
): boolean {
  const planned = Object.entries(setup.substitutions ?? {}).some(
    ([heat, byGate]) =>
      Number(heat) > played.length &&
      Object.values(byGate).some((s) => s.kind === "tactic" && s.rider.id === riderId),
  );
  return (
    planned ||
    played.some((heat) =>
      heat.riders.some((r) => r.riderId === riderId && r.substitution === "tactic"),
    )
  );
}

/** In how many heats the rider rides (or is planned to ride). */
export function eventRidesOf(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  riderId: string,
): number {
  let rides = 0;
  for (let number = 1; number <= setup.format.heats.length; number++) {
    if (ridersOf(setup, played, number).includes(riderId)) rides++;
  }
  return rides;
}

/** The most heats a rider may ride: the reserve has his own limit, a tactical rider one more than the rest. */
export function eventHeatLimit(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  riderId: string,
  slot: number,
): number {
  const rules = setup.format.substitutions;
  if (slot === eventReserveSlot(setup.format)) return rules.reserveMaxHeats;
  return isEventTactical(setup, played, riderId)
    ? rules.maxHeatsPerRiderWithTactical
    : rules.maxHeatsPerRider;
}

/** The planned start on a gate, without any substitution there. */
function plannedStart(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heat: number,
  gate: number,
): EventStart {
  return eventStarts(withEventSubstitution(setup, heat, gate, null), played, heat)[gate - 1]!;
}

/**
 * Can `substitution` replace the planned rider on `gate` (1-4) of heat `heatNumber`?
 * `played` = the heats ridden so far. A substitution already planned on that gate is ignored (it is being replaced).
 */
export function validateEventSubstitution(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heatNumber: number,
  gate: number,
  substitution: Substitution,
): EventSubstitutionCheck {
  const { format } = setup;
  const rules = format.substitutions;
  const total = format.heats.length;

  if (!Number.isInteger(heatNumber) || heatNumber < 1 || heatNumber > total) {
    return fail(`Heat must be 1-${total}`);
  }
  if (heatNumber <= played.length) return fail("Heat has already been ridden");
  if (!Number.isInteger(gate) || gate < 1 || gate > 4) return fail("Gate must be 1-4");
  if (format.heats[heatNumber - 1]!.rankAfter !== undefined && heatNumber !== played.length + 1) {
    return fail(
      "Riders of this heat are decided by the ranking, change it when it is the next heat",
    );
  }

  const base = withEventSubstitution(setup, heatNumber, gate, null);
  const planned = plannedStart(setup, played, heatNumber, gate);
  const squad = setup.teams[planned.team]!;
  const rider = substitution.rider;
  const slot = squad.findIndex((r) => r.id === rider.id) + 1;

  if (slot === 0) return fail("Rider is not in the squad of this team");
  if (squad[planned.slot - 1]!.id === rider.id) return fail("A rider cannot replace himself");

  if (substitution.kind === "normal") {
    if (slot !== eventReserveSlot(format))
      return fail("Only the reserve can be a normal substitute");
  } else {
    const tactical = rules.tactical;
    if (!tactical) return fail("Tactical substitution is not used in this match");
    if (slot > format.startersPerTeam)
      return fail("Tactical substitute must be one of the starters");
    if (heatNumber !== played.length + 1) {
      return fail("Tactical substitution can be set only for the next heat");
    }
    if (heatNumber < tactical.fromHeat) {
      return fail(`Tactical substitution is allowed from heat ${tactical.fromHeat}`);
    }
    const totals = eventTotals(setup, played.slice(0, format.tableHeats));
    const deficit = Math.max(...totals) - totals[planned.team]!;
    if (deficit < tactical.trailingBy) {
      return fail(
        `Tactical substitution needs a ${tactical.trailingBy}-point deficit to the leader`,
      );
    }
    if (tactical.oncePerRider && isEventTactical(base, played, rider.id)) {
      return fail("Rider was already tactical once");
    }
  }

  const next = withEventSubstitution(base, heatNumber, gate, substitution);
  if (new Set(ridersOf(next, played, heatNumber)).size < 4) {
    return fail("Rider already rides in this heat");
  }

  const rides = eventRidesOf(next, played, rider.id);
  const limit = eventHeatLimit(next, played, rider.id, slot);
  if (rides > limit) {
    return fail(
      slot === eventReserveSlot(format)
        ? `Reserve can ride at most ${limit} heats`
        : `Rider can ride at most ${limit} heats`,
    );
  }
  return { ok: true };
}

export type EventSubstitutionChoice = {
  rider: EngineRider;
  slot: number;
  kind: SubstitutionKind;
  check: EventSubstitutionCheck;
};

/**
 * Every substitution that could be tried on a gate, with its verdict: the reserve as a normal substitute and
 * the other starters as tactical ones. The UI shows the ones that are not allowed as disabled, with the error.
 */
export function eventGateChoices(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heatNumber: number,
  gate: number,
): { planned: EventStart; choices: EventSubstitutionChoice[] } {
  const planned = plannedStart(setup, played, heatNumber, gate);
  const squad = setup.teams[planned.team]!;
  const reserve = eventReserveSlot(setup.format);

  const choices = squad.flatMap((rider, i): EventSubstitutionChoice[] => {
    const slot = i + 1;
    if (slot === planned.slot) return [];
    const kind: SubstitutionKind = slot === reserve ? "normal" : "tactic";
    return [
      {
        rider,
        slot,
        kind,
        check: validateEventSubstitution(setup, played, heatNumber, gate, { rider, kind }),
      },
    ];
  });
  return { planned, choices };
}
