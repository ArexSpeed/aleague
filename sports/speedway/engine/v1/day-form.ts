import { createRng } from "./rng";
import { DAY_FORM_RANGE } from "./tuning";

/**
 * Hidden form of the day in percent (100 = base skills). It is fixed for one rider in one match:
 * the same seed and rider always give the same value. Nothing but the engine should read it.
 */
export function rollDayForm(seed: string, riderId: string): number {
  const roll = createRng(`${seed}:day-form:${riderId}`)();
  return 100 * (1 + DAY_FORM_RANGE * (2 * roll - 1));
}
