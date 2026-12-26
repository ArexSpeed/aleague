import type { EngineRider } from "./types";

export const SQUAD_SIZE = 8;
export const JUNIOR_MAX_AGE = 21;

/** How many riders a match squad has and what the junior rule is. The format gives the size, the competition the rule. */
export type SquadRules = {
  size: number;
  /**
   * "slots": seniors first, the last 3 slots are juniors (club league).
   * "none": the best riders, any age (Nation League). "only": juniors only (Nation Junior).
   */
  juniors: "slots" | "none" | "only";
};

export const CLASSIC_SQUAD_RULES: SquadRules = { size: SQUAD_SIZE, juniors: "slots" };

const CLASSIC_JUNIOR_SLOTS = 3;

/** Overall rating shown to the engine's coach: mean skill, scaled by form. */
export const overall = (r: EngineRider) =>
  ((r.strength + r.technique + r.fighting + r.reflex + r.condition) / 5) * (r.form / 100);

/**
 * Default match squad, best riders first. Default rules = the club league squad of 8: slots 1-5 seniors,
 * 6-8 juniors (age <= 21), each group best first. A club short of juniors or seniors fills the gap
 * with its best remaining riders.
 */
export function pickSquad<T extends EngineRider & { age: number }>(
  riders: T[],
  rules: SquadRules = CLASSIC_SQUAD_RULES,
  score: (rider: T) => number = overall,
): T[] {
  const { size } = rules;
  const ranked = [...riders].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));

  if (rules.juniors === "none") {
    if (ranked.length < size) throw new Error(`Squad needs ${size} riders, got ${riders.length}`);
    return ranked.slice(0, size);
  }

  if (rules.juniors === "only") {
    const juniors = ranked.filter((r) => r.age <= JUNIOR_MAX_AGE).slice(0, size);
    if (juniors.length < size) throw new Error(`Squad needs ${size} juniors, got ${juniors.length}`);
    return juniors;
  }

  const seniors = ranked.filter((r) => r.age > JUNIOR_MAX_AGE).slice(0, size - CLASSIC_JUNIOR_SLOTS);
  const juniors = ranked.filter((r) => r.age <= JUNIOR_MAX_AGE).slice(0, CLASSIC_JUNIOR_SLOTS);

  const taken = new Set([...seniors, ...juniors]);
  const rest = ranked.filter((r) => !taken.has(r));
  while (seniors.length < size - CLASSIC_JUNIOR_SLOTS && rest.length > 0) seniors.push(rest.shift()!);
  while (juniors.length < CLASSIC_JUNIOR_SLOTS && rest.length > 0) juniors.push(rest.shift()!);

  const squad = [...seniors, ...juniors];
  if (squad.length < size) throw new Error(`Squad needs ${size} riders, got ${riders.length}`);
  return squad;
}
