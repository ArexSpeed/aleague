import { JUNIOR_MAX_AGE, overall } from "../../engine/v1/squad";
import type { EngineRider } from "../../engine/v1/types";
import type { StoredTeamEvent } from "../../types/team-event";
import { clubRiders } from "../match-setup";
import type { ChangeRiderResult } from "../team-event/lineup";

/** Starters of a Regio squad; one reserve follows them. */
const STARTERS = 4;

export type RegioLineupRules = { minJuniorsAmongRiders: number; reserveMustBeJunior: boolean };

/**
 * Default Regio squad, rider ids by slot: 4 starters (slots 1-4) and the reserve (slot 5). The best riders
 * start; the weakest seniors give way until the junior minimum is met. Pure.
 */
export function pickRegioSquad(
  riders: readonly (EngineRider & { age: number })[],
  rules: RegioLineupRules,
  score: (rider: EngineRider) => number = overall,
): string[] {
  const ranked = [...riders].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  const isJunior = (r: { age: number }) => r.age <= JUNIOR_MAX_AGE;

  const starters = ranked.slice(0, STARTERS);
  let missing = rules.minJuniorsAmongRiders - starters.filter(isJunior).length;
  for (const junior of ranked.slice(STARTERS).filter(isJunior)) {
    if (missing <= 0) break;
    const out = starters.findLastIndex((r) => !isJunior(r));
    starters.splice(out, 1);
    starters.push(junior);
    missing--;
  }

  const reserve = ranked.find(
    (r) => !starters.includes(r) && (!rules.reserveMustBeJunior || isJunior(r)),
  );
  if (starters.length < STARTERS || missing > 0 || !reserve) {
    throw new Error("Not enough riders (or juniors) for a Regio squad");
  }
  return [...starters, reserve].map((r) => r.id);
}

/**
 * Puts a rider on a seat (slots 1-4 = starters, 5 = reserve) before heat 1. A rider from the squad swaps
 * numbers, one from outside takes the seat. The junior rules must still hold. Messages are shown to the user.
 */
export function changeRegioRider(input: {
  stored: StoredTeamEvent;
  team: number;
  slot: number;
  riderId: string;
  rules: RegioLineupRules;
  /** Riders before the reserve (club Pairs have 2). */
  starters?: number;
}): ChangeRiderResult {
  const { stored, team, slot, riderId, rules, starters = STARTERS } = input;
  if (stored.heats.length > 0) {
    return { ok: false, error: "The match has started, the squads are locked" };
  }
  const squad = stored.squads[team];
  if (!squad) return { ok: false, error: "Unknown team" };
  if (!Number.isInteger(slot) || slot < 1 || slot > starters + 1) {
    return { ok: false, error: `A squad has seats 1-${starters + 1}` };
  }
  const roster = new Map(clubRiders(stored.nations[team]!).map((r) => [r.id, r]));
  if (!roster.has(riderId)) return { ok: false, error: "Rider is not from this club" };

  const next = [...squad];
  const from = next.indexOf(riderId);
  if (from >= 0) [next[slot - 1], next[from]] = [next[from]!, next[slot - 1]!];
  else next[slot - 1] = riderId;

  const isJunior = (id: string) => (roster.get(id)?.age ?? 99) <= JUNIOR_MAX_AGE;
  if (rules.reserveMustBeJunior && !isJunior(next[starters]!)) {
    return { ok: false, error: `The reserve must be a junior (${JUNIOR_MAX_AGE} or younger)` };
  }
  if (next.slice(0, starters).filter(isJunior).length < rules.minJuniorsAmongRiders) {
    return {
      ok: false,
      error: `Riders 1-4 need at least ${rules.minJuniorsAmongRiders} junior`,
    };
  }
  return { ok: true, squads: stored.squads.map((ids, i) => (i === team ? next : [...ids])) };
}
