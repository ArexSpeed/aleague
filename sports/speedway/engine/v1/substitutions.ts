import { heatCount, type MatchFormat, type SubstitutionRules } from "./format";
import { heatStarts, matchScore, riderOf, type MatchSetup, type PlayedHeat } from "./match";
import type { Substitution } from "./types";

export type SubstitutionCheck = { ok: true } | { ok: false; error: string };

const fail = (error: string): SubstitutionCheck => ({ ok: false, error });

/** Nation League has one reserve, the club league the juniors 6-8. */
const normalSubstituteError = (slots: readonly number[]) =>
  slots.length === 1
    ? "Only the reserve can be a normal substitute"
    : `Only slots ${slots.join(", ")} can be a normal substitute`;

/** The setup with the substitution of one gate replaced (null = removed). */
export function withSubstitution(
  setup: MatchSetup,
  heat: number,
  gate: number,
  substitution: Substitution | null,
): MatchSetup {
  const byGate: Record<number, Substitution> = { ...(setup.substitutions?.[heat] ?? {}) };
  if (substitution) byGate[gate] = substitution;
  else delete byGate[gate];
  return { ...setup, substitutions: { ...setup.substitutions, [heat]: byGate } };
}

/** Rider ids who ride (or are planned to ride) heat `number`: the result if it was ridden, otherwise the projection. */
const ridersOf = (setup: MatchSetup, played: PlayedHeat[], number: number): string[] =>
  number <= played.length
    ? played[number - 1]!.riders.map((r) => r.riderId)
    : heatStarts(setup, played, number).map((s) => riderOf(setup, s).id);

/** Rode, or is planned to ride, as a tactical substitute. */
export function isTactical(setup: MatchSetup, played: PlayedHeat[], riderId: string): boolean {
  const planned = Object.values(setup.substitutions ?? {}).some((byGate) =>
    Object.values(byGate).some((s) => s.kind === "tactic" && s.rider.id === riderId),
  );
  return (
    planned ||
    played.some((heat) =>
      heat.riders.some((r) => r.riderId === riderId && r.substitution === "tactic"),
    )
  );
}

/** In how many heats the rider rides (or is planned to ride) in this setup. */
export function ridesOf(
  setup: MatchSetup,
  played: PlayedHeat[],
  total: number,
  riderId: string,
): number {
  return Array.from({ length: total }, (_, i) => ridersOf(setup, played, i + 1)).filter((ids) =>
    ids.includes(riderId),
  ).length;
}

/** The most heats a rider may ride: one more after a tactical ride, the reserve has his own limit without it. */
export function heatLimit(
  rules: SubstitutionRules,
  setup: MatchSetup,
  played: PlayedHeat[],
  riderId: string,
  slot: number,
): number {
  if (isTactical(setup, played, riderId)) return rules.maxHeatsPerRiderWithTactical;
  return slot === rules.reserveSlot ? rules.reserveMaxHeats : rules.maxHeatsPerRider;
}

/**
 * Can `substitution` replace the planned rider on `gate` (1-4) of heat `heatNumber`?
 * `played` = the heats ridden so far. The substitution already planned on that gate is ignored (it is being replaced).
 * A normal substitution (the reserve) can be planned for any heat not ridden yet. A tactical one only for the next
 * heat, because the deficit is known only after the previous heat.
 * Never throws: a broken rule is `{ ok: false, error }`.
 */
export function validateSubstitution(
  format: MatchFormat,
  setup: MatchSetup,
  played: PlayedHeat[],
  heatNumber: number,
  gate: number,
  substitution: Substitution,
): SubstitutionCheck {
  const rules = format.substitutions;
  if (!rules) return { ok: true };

  const total = heatCount(format);
  if (!Number.isInteger(heatNumber) || heatNumber < 1 || heatNumber > total) {
    return fail(`Heat must be 1-${total}`);
  }
  if (heatNumber <= played.length) return fail("Heat has already been ridden");
  if (!Number.isInteger(gate) || gate < 1 || gate > 4) return fail("Gate must be 1-4");

  const base = withSubstitution({ ...setup, format }, heatNumber, gate, null);
  const planned = heatStarts(base, played, heatNumber)[gate - 1]!;
  const squad = planned.side === "home" ? base.home : base.away;
  const lastTactical = Math.max(...format.tacticalSlots);
  const rider = substitution.rider;

  if (!format.tacticalSlots.includes(planned.slot)) {
    return fail(`Only riders 1-${lastTactical} can be replaced`);
  }
  if (squad[planned.slot - 1]!.id === rider.id) return fail("A rider cannot replace himself");

  const slot = squad.findIndex((r) => r.id === rider.id) + 1; // 0 = not in this squad
  const juniorStart = rules.juniorSlots.includes(planned.slot);
  if (juniorStart && !rules.juniorSlots.includes(slot)) {
    return fail("A junior can be replaced only by another junior");
  }
  if (substitution.kind === "normal") {
    if (juniorStart && slot !== rules.reserveSlot) {
      return fail("A junior can be replaced as a normal change only by the reserve");
    }
    if (!format.normalSubstituteSlots.includes(slot)) {
      return fail(normalSubstituteError(format.normalSubstituteSlots));
    }
  } else if (!format.tacticalSlots.includes(slot)) {
    return fail(`Tactical substitute must be one of riders 1-${lastTactical}`);
  }

  const next = withSubstitution(base, heatNumber, gate, substitution);
  if (new Set(ridersOf(next, played, heatNumber)).size < 4)
    return fail("Rider already rides in this heat");

  if (substitution.kind === "tactic") {
    if (heatNumber !== played.length + 1) {
      return fail("Tactical substitution can be set only for the next heat");
    }
    const score = matchScore(played);
    const deficit = planned.side === "home" ? score.away - score.home : score.home - score.away;
    if (deficit < rules.tactical.trailingBy) {
      return fail(`Tactical substitution needs a ${rules.tactical.trailingBy}-point deficit`);
    }
    if (rules.tactical.oncePerRider && isTactical(base, played, rider.id)) {
      return fail("Rider was already tactical once");
    }
  }

  const rides = ridesOf(next, played, total, rider.id);
  const limit = heatLimit(rules, next, played, rider.id, slot);
  if (rides > limit) {
    return fail(
      slot === rules.reserveSlot
        ? `Reserve can ride at most ${limit} heats`
        : `Rider can ride at most ${limit} heats`,
    );
  }

  return { ok: true };
}

/**
 * Points of every rider in his own score: a tactical substitute's points are multiplied by
 * `tacticalPointsMultiplier`. `matchScore` (the team's score) is not affected: it stays the sum of the heat points.
 */
export function riderPoints(
  format: MatchFormat,
  heats: readonly PlayedHeat[],
): Map<string, number> {
  const multiplier = format.substitutions?.tacticalPointsMultiplier ?? 1;
  const points = new Map<string, number>();
  for (const heat of heats) {
    for (const r of heat.riders) {
      const scored = r.points * (r.substitution === "tactic" ? multiplier : 1);
      points.set(r.riderId, (points.get(r.riderId) ?? 0) + scored);
    }
  }
  return points;
}
