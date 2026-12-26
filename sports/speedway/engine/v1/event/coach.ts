import { DEFAULT_COACH, type CoachProfile } from "../coach-config";
import { simulateHeat, type HeatEntry } from "../heat";
import { createRng } from "../rng";
import type { EngineRider, SubstitutionKind } from "../types";
import { eventReserveSlot } from "./format";
import { eventRiderOf, eventStarts, eventTotals, playEventHeat } from "./match";
import { eventGateChoices, eventRidesOf, withEventSubstitution } from "./substitutions";
import type { EventPlayedHeat, EventSetup } from "./types";

/**
 * The coach of a match of more than two teams (Fours, Pairs, Regio). It has no rules of its own: it only
 * picks among the changes validateEventSubstitution allows, so every format keeps its own rules.
 */

export type EventCoachMove = {
  team: number;
  heat: number;
  gate: number;
  riderId: string;
  kind: SubstitutionKind;
  reason: "form" | "trailing" | "rotation";
};

/** A starter scoring at most this share of an average rider may give one ride to the reserve. */
const ROTATION_SHARE = 0.6;

/** What a coach can know: never the hidden form of the day. */
const believed = (rider: EngineRider): EngineRider => ({ ...rider, dayForm: undefined });

function blind(setup: EventSetup): EventSetup {
  const substitutions = Object.fromEntries(
    Object.entries(setup.substitutions ?? {}).map(([heat, byGate]) => [
      heat,
      Object.fromEntries(
        Object.entries(byGate).map(([gate, s]) => [gate, { ...s, rider: believed(s.rider) }]),
      ),
    ]),
  );
  return { ...setup, teams: setup.teams.map((squad) => squad.map(believed)), substitutions };
}

/** Mean points of every entry over `runs` heats. The same `key` = the same luck for compared lineups. */
function expectedPoints(entries: HeatEntry[], setup: EventSetup, key: string, runs: number) {
  const total = entries.map(() => 0);
  for (let run = 0; run < runs; run++) {
    const result = simulateHeat(entries, setup.conditions, createRng(`${key}:${run}`), setup.luck);
    for (const r of result) total[r.gate - 1]! += setup.format.pointsByPosition[r.position - 1]!;
  }
  return total.map((points) => points / runs);
}

/** Points above expectation of one ridden heat. A ridden heat never changes, so it is computed once. */
const surplusCache = new WeakMap<EventPlayedHeat, [string, number][]>();

function surplusOf(setup: EventSetup, heat: EventPlayedHeat, profile: CoachProfile) {
  const cached = surplusCache.get(heat);
  if (cached) return cached;

  const known = new Map(setup.teams.flat().map((r) => [r.id, r]));
  const entries = heat.riders.map((r) => ({ rider: known.get(r.riderId)!, gate: r.gate }));
  const expected = expectedPoints(
    entries,
    setup,
    `${setup.seed}:coach:evidence:${heat.number}`,
    profile.evidenceRuns,
  );
  const surplus = heat.riders.map((r): [string, number] => [
    r.riderId,
    r.points - expected[r.gate - 1]!,
  ]);
  surplusCache.set(heat, surplus);
  return surplus;
}

/** Per rider: points per heat above the expectation so far, shrunk by how few heats that is. */
function evidenceOf(setup: EventSetup, played: readonly EventPlayedHeat[], profile: CoachProfile) {
  const tally = new Map<string, { heats: number; surplus: number }>();
  for (const heat of played) {
    for (const [id, surplus] of surplusOf(setup, heat, profile)) {
      const entry = tally.get(id) ?? { heats: 0, surplus: 0 };
      entry.heats += 1;
      entry.surplus += surplus;
      tally.set(id, entry);
    }
  }
  return new Map([...tally].map(([id, t]) => [id, t.surplus / (t.heats + profile.evidencePrior)]));
}

type Candidate = { gate: number; rider: EngineRider; kind: SubstitutionKind };

/** The changes the rules allow on the gates of one team in `heat`. */
function legalChanges(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heat: number,
  gates: readonly number[],
): Candidate[] {
  return gates.flatMap((gate) =>
    eventGateChoices(setup, played, heat, gate)
      .choices.filter((choice) => choice.check.ok)
      .map(({ rider, kind }) => ({ gate, rider, kind })),
  );
}

/** The change that adds the most expected points to the team, if it beats its threshold. */
function bestChange(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heat: number,
  team: number,
  candidates: Candidate[],
  evidence: Map<string, number>,
  profile: CoachProfile,
): Candidate | null {
  if (candidates.length === 0) return null;
  const starts = eventStarts(setup, played, heat);
  const entries: HeatEntry[] = starts.map((s, i) => ({
    rider: eventRiderOf(setup, s),
    gate: i + 1,
  }));

  const value = (lineup: HeatEntry[], runs: number) => {
    const points = expectedPoints(lineup, setup, `${setup.seed}:coach:${heat}`, runs);
    return lineup.reduce(
      (sum, e, i) =>
        starts[i]!.team === team ? sum + points[i]! + (evidence.get(e.rider.id) ?? 0) : sum,
      0,
    );
  };
  const lineupWith = ({ gate, rider }: Candidate) =>
    entries.map((e) => (e.gate === gate ? { rider, gate } : e));

  const screenBase = value(entries, profile.screenRuns);
  const finalists = candidates
    .map((candidate) => ({
      candidate,
      screened: value(lineupWith(candidate), profile.screenRuns) - screenBase,
    }))
    .sort((a, b) => b.screened - a.screened)
    .slice(0, profile.finalists);

  const baseline = value(entries, profile.runs);
  let best: Candidate | null = null;
  let bestGain = 0;
  for (const { candidate } of finalists) {
    const gain = value(lineupWith(candidate), profile.runs) - baseline;
    const threshold = candidate.kind === "tactic" ? profile.minGainTactic : profile.minGainNormal;
    if (gain >= threshold && gain > bestGain) {
      best = candidate;
      bestGain = gain;
    }
  }
  return best;
}

/** The reserve has not ridden yet: after a third of the match he replaces the starter doing worst today. */
function rotationChange(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  heat: number,
  team: number,
  gates: readonly number[],
  profile: CoachProfile,
): Candidate | null {
  const { format } = setup;
  if (heat <= format.tableHeats / 3 || format.heats[heat - 1]!.rankAfter !== undefined) return null;

  const reserve = setup.teams[team]![eventReserveSlot(format) - 1]!;
  if (eventRidesOf(setup, played, reserve.id) >= profile.rotationRides) return null;

  const average = format.pointsByPosition.reduce((a, b) => a + b, 0) / 4;
  const starts = eventStarts(setup, played, heat);
  const poor = gates
    .map((gate) => {
      const id = eventRiderOf(setup, starts[gate - 1]!).id;
      const rides = played.flatMap((h) => h.riders.filter((r) => r.riderId === id));
      const form = rides.reduce((sum, r) => sum + r.points, 0) / (rides.length || 1);
      return { gate, rides: rides.length, form };
    })
    .filter((r) => r.rides >= 2 && r.form <= average * ROTATION_SHARE)
    .sort((a, b) => a.form - b.form);

  for (const { gate } of poor) {
    const change = legalChanges(setup, played, heat, [gate]).find((c) => c.rider.id === reserve.id);
    if (change) return change;
  }
  return null;
}

/**
 * The changes all coaches want for the next heat. Pure and deterministic. Gates somebody already changed
 * are left alone. `teams`: the teams that have a coach (default all).
 */
export function planEventCoachMoves(
  setup: EventSetup,
  played: readonly EventPlayedHeat[],
  profile: CoachProfile = DEFAULT_COACH,
  teams: readonly number[] = setup.teams.map((_, team) => team),
): EventCoachMove[] {
  const heat = played.length + 1;
  if (heat > setup.format.heats.length) return [];

  let seen = blind(setup);
  const evidence = evidenceOf(seen, played, profile);
  const totals = eventTotals(seen, played);
  const leader = Math.max(...totals);
  const moves: EventCoachMove[] = [];

  for (const team of teams) {
    const lead = totals[team]! - Math.max(...totals.filter((_, i) => i !== team));
    const freeGates = () =>
      eventStarts(seen, played, heat).flatMap((start, i) =>
        start.team === team && !start.substitute ? [i + 1] : [],
      );
    const apply = ({ gate, rider, kind }: Candidate, reason: EventCoachMove["reason"]) => {
      seen = withEventSubstitution(seen, heat, gate, { rider, kind });
      moves.push({ team, heat, gate, riderId: rider.id, kind, reason });
    };

    let changed = 0;
    // A safe lead: no more chasing points, only the rotation below.
    while (lead < profile.safeLead && changed < profile.maxChangesPerHeat) {
      const candidates = legalChanges(seen, played, heat, freeGates());
      const change = bestChange(seen, played, heat, team, candidates, evidence, profile);
      if (!change) break;
      const trailing = change.kind === "tactic" && totals[team]! < leader;
      apply(change, trailing ? "trailing" : "form");
      changed += 1;
    }

    if (changed === 0) {
      const change = rotationChange(seen, played, heat, team, freeGates(), profile);
      if (change) apply(change, "rotation");
    }
  }
  return moves;
}

/** Plays the heats that are left, the coaches planning every heat before it starts. */
export function finishEventWithCoach(
  setup: EventSetup,
  played: readonly EventPlayedHeat[] = [],
  profile: CoachProfile = DEFAULT_COACH,
  teams?: readonly number[],
): { heats: EventPlayedHeat[]; moves: EventCoachMove[] } {
  const heats = [...played];
  const moves: EventCoachMove[] = [];
  let current = setup;

  while (heats.length < setup.format.heats.length) {
    const planned = planEventCoachMoves(current, heats, profile, teams);
    for (const move of planned) {
      const rider = current.teams[move.team]!.find((r) => r.id === move.riderId)!;
      current = withEventSubstitution(current, move.heat, move.gate, { rider, kind: move.kind });
    }
    moves.push(...planned);
    heats.push(playEventHeat(current, heats));
  }
  return { heats, moves };
}
