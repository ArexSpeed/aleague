import { JUNIOR_MAX_AGE, overall } from "../../engine/v1/squad";
import type { EngineRider } from "../../engine/v1/types";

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
): string[] {
  const ranked = [...riders].sort((a, b) => overall(b) - overall(a) || a.id.localeCompare(b.id));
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
