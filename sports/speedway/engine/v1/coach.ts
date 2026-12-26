import { DEFAULT_COACH, type CoachProfile } from "./coach-config";
import { heatCount } from "./format";
import { simulateHeat, type HeatEntry } from "./heat";
import {
  formatOf,
  heatStarts,
  matchScore,
  playNextHeat,
  POINTS_BY_POSITION,
  riderOf,
  type MatchSetup,
  type PlayedHeat,
} from "./match";
import { createRng } from "./rng";
import { heatLimit, ridesOf, validateSubstitution, withSubstitution } from "./substitutions";
import type { EngineRider, Side, SubstitutionKind } from "./types";

/** A substitution the coach wants for the next heat. */
export type CoachMove = {
  side: Side;
  heat: number;
  gate: number;
  riderId: string;
  kind: SubstitutionKind;
  /** Expected own points added to the heat (after the evidence of the match so far). */
  gain: number;
  reason: "form" | "trailing" | "rotation";
};

const BOTH_SIDES: readonly Side[] = ["home", "away"];

/** What a coach can know: the skills and the form, never the hidden form of the day. */
const believed = (rider: EngineRider): EngineRider => ({ ...rider, dayForm: undefined });

/** The same match as the coach sees it. Everything below works on this copy, so a leak is impossible. */
function blind(setup: MatchSetup): MatchSetup {
  const substitutions = Object.fromEntries(
    Object.entries(setup.substitutions ?? {}).map(([heat, byGate]) => [
      heat,
      Object.fromEntries(
        Object.entries(byGate).map(([gate, s]) => [gate, { ...s, rider: believed(s.rider) }]),
      ),
    ]),
  );
  return {
    ...setup,
    home: setup.home.map(believed),
    away: setup.away.map(believed),
    substitutions,
  };
}

/**
 * Mean points of every entry over `runs` simulated heats. The random numbers depend only on `key` and the
 * run, so two lineups compared with the same key face the same luck (common random numbers).
 */
function expectedPoints(
  entries: HeatEntry[],
  setup: MatchSetup,
  key: string,
  runs: number,
): number[] {
  const total = entries.map(() => 0);
  for (let run = 0; run < runs; run++) {
    const result = simulateHeat(entries, setup.conditions, createRng(`${key}:${run}`), setup.luck);
    for (const r of result) total[r.gate - 1]! += POINTS_BY_POSITION[r.position - 1]!;
  }
  return total.map((points) => points / runs);
}

const sideOf = (setup: MatchSetup, side: Side) => (side === "home" ? setup.home : setup.away);

function ridersById(setup: MatchSetup): Map<string, EngineRider> {
  const all = [...setup.home, ...setup.away];
  for (const byGate of Object.values(setup.substitutions ?? {})) {
    for (const s of Object.values(byGate)) all.push(s.rider);
  }
  return new Map(all.map((r) => [r.id, r]));
}

/**
 * Per rider: how many points per heat he scored above (below) the expectation in the heats ridden so far,
 * shrunk by how few heats that is: weight = k / (k + prior). This is the only thing the coach learns
 * about the form of the day.
 */
function evidenceOf(setup: MatchSetup, played: PlayedHeat[], profile: CoachProfile) {
  const known = ridersById(setup);
  const tally = new Map<string, { heats: number; surplus: number }>();

  for (const heat of played) {
    const entries: HeatEntry[] = [];
    for (const r of heat.riders) {
      const rider = known.get(r.riderId);
      if (rider) entries.push({ rider, gate: r.gate });
    }
    if (entries.length !== 4) continue;
    const expected = expectedPoints(
      entries,
      setup,
      `${setup.seed}:coach:evidence:${heat.number}`,
      profile.evidenceRuns,
    );
    heat.riders.forEach((r) => {
      const entry = tally.get(r.riderId) ?? { heats: 0, surplus: 0 };
      entry.heats += 1;
      entry.surplus += r.points - expected[r.gate - 1]!;
      tally.set(r.riderId, entry);
    });
  }

  const adjustment = new Map<string, number>();
  for (const [id, { heats, surplus }] of tally) {
    const weight = heats / (heats + profile.evidencePrior);
    adjustment.set(id, (weight * surplus) / heats);
  }
  return adjustment;
}

/** Points ahead of the other side (negative = behind). */
function leadOf(played: PlayedHeat[], side: Side): number {
  const score = matchScore(played);
  return side === "home" ? score.home - score.away : score.away - score.home;
}

type Candidate = { gate: number; rider: EngineRider; slot: number; kind: SubstitutionKind };

/** The rules of the format plus the ride limit once the nominated heats ahead are counted. */
function isAllowed(
  setup: MatchSetup,
  played: PlayedHeat[],
  heat: number,
  { gate, rider, slot, kind }: Candidate,
): boolean {
  const format = formatOf(setup);
  const substitution = { rider, kind };
  if (!validateSubstitution(format, setup, played, heat, gate, substitution).ok) return false;

  // A nominated heat ahead can still pick a rider who is not projected into it yet (it depends on heats not
  // ridden yet), and the validation cannot see that. Such a rider must have one ride to spare.
  const nominatedAhead = Object.keys(format.nominated.heats)
    .map(Number)
    .filter((n) => n > heat);
  const next = withSubstitution(setup, heat, gate, substitution);
  const projected = nominatedAhead.some((n) =>
    heatStarts(next, played, n).some((s) => riderOf(next, s).id === rider.id),
  );
  const spare = nominatedAhead.length > 0 && !projected ? 1 : 0;
  const limit = heatLimit(format.substitutions!, next, played, rider.id, slot);
  return ridesOf(next, played, heatCount(format), rider.id) + spare <= limit;
}

/**
 * The match is as good as decided: the pure reserve gets a ride instead of the regular rider who has
 * scored the most (he can rest). No simulation, this is about the whole season, not about this heat.
 */
function rotationMove(
  setup: MatchSetup,
  played: PlayedHeat[],
  heat: number,
  side: Side,
  profile: CoachProfile,
): CoachMove | null {
  const format = formatOf(setup);
  const lead = leadOf(played, side);
  if (lead < profile.rotationLead && -lead < profile.rotationDeficit) return null;
  if (heat < profile.rotationFromHeat || format.nominated.heats[heat]) return null;

  const slot = format.substitutions!.reserveSlot;
  const reserve = sideOf(setup, side)[slot - 1];
  if (!reserve) return null;
  if (ridesOf(setup, played, heatCount(format), reserve.id) >= profile.rotationRides) return null;

  const points = (id: string) =>
    played.reduce(
      (sum, h) => sum + h.riders.reduce((a, r) => (r.riderId === id ? a + r.points : a), 0),
      0,
    );
  const rested = heatStarts(setup, played, heat)
    .map((start, i) => ({ start, gate: i + 1, id: riderOf(setup, start).id }))
    .filter(({ start, gate }) => start.side === side && !setup.substitutions?.[heat]?.[gate])
    .sort((a, b) => points(a.id) - points(b.id));

  for (const { gate } of rested) {
    if (isAllowed(setup, played, heat, { gate, rider: reserve, slot, kind: "normal" })) {
      return { side, heat, gate, riderId: reserve.id, kind: "normal", gain: 0, reason: "rotation" };
    }
  }
  return null;
}

/** The best substitution of one side for `heat`, or null when nothing beats its threshold. */
function bestMove(
  setup: MatchSetup,
  played: PlayedHeat[],
  heat: number,
  side: Side,
  trailing: boolean,
  evidence: Map<string, number>,
  profile: CoachProfile,
): CoachMove | null {
  const format = formatOf(setup);
  const starts = heatStarts(setup, played, heat);
  const entries: HeatEntry[] = starts.map((s, i) => ({ rider: riderOf(setup, s), gate: i + 1 }));
  const key = `${setup.seed}:coach:${heat}`;
  const own = entries.filter((_, i) => starts[i]!.side === side);

  /** Own expected points of a lineup: simulated points plus what the match has shown about its riders. */
  const value = (lineup: HeatEntry[], runs: number) => {
    const points = expectedPoints(lineup, setup, key, runs);
    return lineup.reduce(
      (sum, e, i) =>
        starts[i]!.side === side ? sum + points[i]! + (evidence.get(e.rider.id) ?? 0) : sum,
      0,
    );
  };
  const lineupWith = ({ gate, rider }: Candidate) =>
    entries.map((e) => (e.gate === gate ? { rider, gate } : e));

  const squad = sideOf(setup, side);
  const candidates: Candidate[] = [];
  for (const entry of own) {
    if (setup.substitutions?.[heat]?.[entry.gate]) continue; // set by the user or already changed
    squad.forEach((rider, index) => {
      const slot = index + 1;
      const options: Candidate[] = [];
      if (format.normalSubstituteSlots.includes(slot)) {
        options.push({ gate: entry.gate, rider, slot, kind: "normal" });
      }
      if (trailing && format.tacticalSlots.includes(slot)) {
        options.push({ gate: entry.gate, rider, slot, kind: "tactic" });
      }
      // A normal change first; a tactic only when the rules allow nothing else (it is used once).
      const allowed = options.find((option) => isAllowed(setup, played, heat, option));
      if (allowed) candidates.push(allowed);
    });
  }

  if (candidates.length === 0) return null;

  // Screen every legal candidate cheaply, then spend the full runs on the best few.
  // The screening runs are the first runs of the full ones, so both compare the same luck.
  const screenBase = value(entries, profile.screenRuns);
  const finalists = candidates
    .map((candidate) => ({
      candidate,
      screened: value(lineupWith(candidate), profile.screenRuns) - screenBase,
    }))
    .sort((a, b) => b.screened - a.screened)
    .slice(0, profile.finalists);

  const baseline = value(entries, profile.runs);
  let best: CoachMove | null = null;
  for (const { candidate } of finalists) {
    const gain = value(lineupWith(candidate), profile.runs) - baseline;
    const { gate, rider, kind } = candidate;
    const threshold = kind === "tactic" ? profile.minGainTactic : profile.minGainNormal;
    if (gain >= threshold && gain > (best?.gain ?? 0)) {
      best = {
        side,
        heat,
        gate,
        riderId: rider.id,
        kind,
        gain,
        reason: kind === "tactic" ? "trailing" : "form",
      };
    }
  }
  return best;
}

/** Puts the moves into a copy of `setup.substitutions` (the real riders are taken from the squads). */
export function applyCoachMoves(setup: MatchSetup, moves: readonly CoachMove[]): MatchSetup {
  const substitutions = { ...setup.substitutions };
  for (const move of moves) {
    const rider = sideOf(setup, move.side).find((r) => r.id === move.riderId);
    if (!rider)
      throw new Error(`Coach move: rider ${move.riderId} is not in the ${move.side} squad`);
    substitutions[move.heat] = {
      ...substitutions[move.heat],
      [move.gate]: { rider, kind: move.kind },
    };
  }
  return { ...setup, substitutions };
}

/**
 * The substitutions both coaches want for the next heat (`played.length + 1`).
 * Pure and deterministic: the same match and history always give the same moves, and the hidden
 * form of the day is never read. Gates the user has already changed are left alone.
 * `sides`: the teams that have a coach (default both).
 */
export function planCoachMoves(
  setup: MatchSetup,
  played: PlayedHeat[],
  profile: CoachProfile = DEFAULT_COACH,
  sides: readonly Side[] = BOTH_SIDES,
): CoachMove[] {
  const format = formatOf(setup);
  const rules = format.substitutions;
  const heat = played.length + 1;
  if (!rules || heat > heatCount(format)) return [];

  let seen = blind(setup);
  const evidence = evidenceOf(seen, played, profile);
  const moves: CoachMove[] = [];

  for (const side of sides) {
    const lead = leadOf(played, side);
    const trailing = -lead >= rules.tactical.trailingBy;
    let changed = 0;

    // A safe lead: no more chasing points, only the rotation below.
    while (lead < profile.safeLead && changed < profile.maxChangesPerHeat) {
      const move = bestMove(seen, played, heat, side, trailing, evidence, profile);
      if (!move) break;
      moves.push(move);
      seen = applyCoachMoves(seen, [move]);
      changed += 1;
    }

    if (changed === 0) {
      const move = rotationMove(seen, played, heat, side, profile);
      if (move) {
        moves.push(move);
        seen = applyCoachMoves(seen, [move]);
      }
    }
  }
  return moves;
}

/** Plays the heats that are left, the coaches planning every heat before it starts. */
export function finishMatchWithCoach(
  setup: MatchSetup,
  played: PlayedHeat[] = [],
  profile: CoachProfile = DEFAULT_COACH,
  sides: readonly Side[] = BOTH_SIDES,
): { heats: PlayedHeat[]; moves: CoachMove[] } {
  const heats = [...played];
  const moves: CoachMove[] = [];
  const total = heatCount(formatOf(setup));
  let current = setup;

  while (heats.length < total) {
    const planned = planCoachMoves(current, heats, profile, sides);
    current = applyCoachMoves(current, planned);
    moves.push(...planned);
    heats.push(playNextHeat(current, heats));
  }
  return { heats, moves };
}
