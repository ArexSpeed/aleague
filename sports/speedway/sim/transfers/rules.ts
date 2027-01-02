/** Pure rules of Teams > Transfers. Club ids; "" = free agent. */

export const MIN_SQUAD_RIDERS = 10;
export const MIN_SQUAD_JUNIORS = 4;

export type Move = { from: string; to: string };

/**
 * What a transfer does with the saved record of this rider and season.
 * One transfer per season; moving the rider back to where he came from cancels it (a mistake).
 */
export function planTransfer(existing: Move | null, next: Move): "insert" | "cancel" | "refuse" {
  if (!existing) return "insert";
  return next.to === existing.from && next.from === existing.to ? "cancel" : "refuse";
}

/**
 * How many riders are missing in a squad. A missing junior counts for both limits, so
 * `missingRiders` is only what is still missing after the missing juniors are added.
 */
export function squadGaps(ages: readonly number[], juniorMaxAge: number) {
  const juniors = ages.filter((age) => age <= juniorMaxAge).length;
  const missingJuniors = Math.max(0, MIN_SQUAD_JUNIORS - juniors);
  const missingRiders = Math.max(0, MIN_SQUAD_RIDERS - ages.length - missingJuniors);
  return { juniors, missingJuniors, missingRiders };
}

/** Riders whose club differs between two squads of one season. New riders are not transfers. */
export function diffTransfers(
  before: readonly { id: string; clubId: string }[],
  after: readonly { id: string; clubId: string }[],
  clubId: (ref: string) => string,
) {
  const start = new Map(before.map((rider) => [rider.id, clubId(rider.clubId)]));
  return after.flatMap((rider) => {
    const from = start.get(rider.id);
    const to = clubId(rider.clubId);
    return from === undefined || from === to ? [] : [{ riderId: rider.id, from, to }];
  });
}
