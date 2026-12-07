export type CycleRow = {
  riderId: string;
  /** Tournament points of T1..Tn, null = not ridden (yet). */
  perTournament: (number | null)[];
  /** Place in T1..Tn, null = not finished (yet). */
  places: (number | null)[];
  total: number;
  /** Finished tournaments the rider won (1st place). */
  wins: number;
  /** Finished tournaments with a place from 1 to 3. */
  podiums: number;
  rank: number;
};

type ByRider = ReadonlyMap<string, number> | null | undefined;

/**
 * Cycle table: the sum of the tournament points. Tie: more tournament wins, then the id so that
 * the order is stable. TODO: confirm the tie-break.
 * `tournaments[n]` = tournament points by rider id of tournament n + 1, or null if not ridden.
 * `places[n]` = place by rider id of tournament n + 1, or null if not finished.
 */
export function cycleTable(
  riderIds: readonly string[],
  tournaments: readonly ByRider[],
  places: readonly ByRider[] = [],
): CycleRow[] {
  const rows: CycleRow[] = riderIds.map((riderId) => {
    const perTournament = tournaments.map((points) => points?.get(riderId) ?? null);
    const riderPlaces = tournaments.map((_, i) => places[i]?.get(riderId) ?? null);
    return {
      riderId,
      perTournament,
      places: riderPlaces,
      total: perTournament.reduce<number>((sum, value) => sum + (value ?? 0), 0),
      wins: riderPlaces.filter((place) => place === 1).length,
      podiums: riderPlaces.filter((place) => place !== null && place <= 3).length,
      rank: 0,
    };
  });

  rows.sort((a, b) => b.total - a.total || b.wins - a.wins || a.riderId.localeCompare(b.riderId));
  rows.forEach((row, i) => {
    row.rank = i + 1;
  });
  return rows;
}
