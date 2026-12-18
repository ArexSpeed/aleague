/**
 * National squads carried from one season to the next. A squad that was saved stays as it was, except
 * riders who can no longer play in it (a junior who is now too old, a rider who is gone): they are
 * replaced by the best eligible riders who are not in the squad yet. Pure: no I/O.
 * A nation that never saved a squad is not carried: the automatic pick is used, and it follows the new skills.
 */

export type SquadCandidate = { id: string; nation: string; age: number; rating: number };

export type CarriedSquad = {
  riderIds: string[];
  /** Riders of the old squad that stay. */
  kept: number;
  /** Riders added instead of those who dropped out. */
  added: number;
};

export function carrySquad(
  saved: readonly string[],
  riders: readonly SquadCandidate[],
  nation: string,
  kind: "open" | "junior",
  rules: { size: number; juniorMaxAge: number },
): CarriedSquad | null {
  const eligible = riders
    .filter((r) => r.nation === nation && (kind === "open" || r.age <= rules.juniorMaxAge))
    // Strongest first, a tie goes to the lower id (same rule as the automatic pick).
    .sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));
  if (eligible.length < rules.size) return null;

  const ok = new Set(eligible.map((r) => r.id));
  const kept = [...new Set(saved)].filter((id) => ok.has(id)).slice(0, rules.size);
  const riderIds = [...kept];
  for (const rider of eligible) {
    if (riderIds.length >= rules.size) break;
    if (!riderIds.includes(rider.id)) riderIds.push(rider.id);
  }
  return { riderIds, kept: kept.length, added: riderIds.length - kept.length };
}
