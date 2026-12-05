import type { PlayedHeat } from "./match";
import type { EngineRider, Side } from "./types";

/** Only the riders in slots 1-6 are ranked. The reserve (slot 7) rides a nominated heat only through a substitution. */
export const RANKED_SLOTS = 6;

type Tally = { points: number; places: [number, number, number, number] };

/**
 * Slots 1-6 of a side, best first (Nation League nominated heats). Order of the key:
 * 1. points in the heats given (the caller cuts them: the format says "after heat 12"),
 * 2. number of 1st, then 2nd, 3rd and 4th places (more is better),
 * 3. statuses of a heat not finished (fewer is better; `statusCounts` is by rider id, the engine has none yet),
 * 4. lower slot number first.
 * Everything is counted by rider id: a substitute scores for himself, never for the rider he replaced.
 */
export function rankTeam(
  heats: readonly PlayedHeat[],
  side: Side,
  squad: readonly EngineRider[],
  statusCounts: ReadonlyMap<string, number> = new Map(),
): number[] {
  const tally = new Map<string, Tally>();
  for (const heat of heats) {
    for (const r of heat.riders) {
      if (r.side !== side) continue;
      const t = tally.get(r.riderId) ?? { points: 0, places: [0, 0, 0, 0] };
      t.points += r.points;
      t.places[r.position - 1]!++;
      tally.set(r.riderId, t);
    }
  }

  const empty: Tally = { points: 0, places: [0, 0, 0, 0] };
  const slots = Array.from({ length: Math.min(RANKED_SLOTS, squad.length) }, (_, i) => i + 1);

  return slots.sort((a, b) => {
    const idA = squad[a - 1]!.id;
    const idB = squad[b - 1]!.id;
    const x = tally.get(idA) ?? empty;
    const y = tally.get(idB) ?? empty;
    if (y.points !== x.points) return y.points - x.points;
    for (let p = 0; p < 4; p++) {
      if (y.places[p] !== x.places[p]) return y.places[p]! - x.places[p]!;
    }
    const statuses = (statusCounts.get(idA) ?? 0) - (statusCounts.get(idB) ?? 0);
    return statuses || a - b;
  });
}
