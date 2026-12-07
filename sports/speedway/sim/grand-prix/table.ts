export type GrandPrixRow = {
  riderId: string;
  /** Season points of R1..Rn, null = not ridden (yet). */
  perRound: (number | null)[];
  /** Place in each round, null = not ridden. */
  places: (number | null)[];
  total: number;
  /** Rounds won. */
  wins: number;
  rank: number;
};

/**
 * Season table of the Grand Prix: the sum of the round points by place (`roundPoints[0]` = 1st).
 * Tie: more round wins, then the better place in the last round ridden, then the id (stable).
 * `rounds[n]` = place by rider id of round n + 1, or null when it has not been ridden.
 */
export function grandPrixTable(
  riderIds: readonly string[],
  rounds: readonly (ReadonlyMap<string, number> | null | undefined)[],
  roundPoints: readonly number[],
): GrandPrixRow[] {
  let lastPlayed = -1;
  rounds.forEach((places, i) => {
    if (places && places.size > 0) lastPlayed = i;
  });

  const lastOf = new Map<string, number>();
  const rows = riderIds.map((riderId): GrandPrixRow => {
    const places = rounds.map((round) => round?.get(riderId) ?? null);
    const perRound = places.map((place) => (place === null ? null : (roundPoints[place - 1] ?? 0)));
    lastOf.set(riderId, lastPlayed >= 0 ? (places[lastPlayed] ?? Infinity) : Infinity);
    return {
      riderId,
      places,
      perRound,
      total: perRound.reduce<number>((sum, value) => sum + (value ?? 0), 0),
      wins: places.filter((place) => place === 1).length,
      rank: 0,
    };
  });

  rows.sort(
    (a, b) =>
      b.total - a.total ||
      b.wins - a.wins ||
      lastOf.get(a.riderId)! - lastOf.get(b.riderId)! ||
      a.riderId.localeCompare(b.riderId),
  );
  rows.forEach((row, i) => {
    row.rank = i + 1;
  });
  return rows;
}

export type GpSeasonRow = {
  riderId: string;
  rank: number;
  points: number;
  wins: number;
  lastRoundPlace: number | null;
  results: number[];
};

export type GrandPrixRoundResult = {
  riderId: string;
  place: number;
};

export function gpSeasonTable(
  riderIds: readonly string[],
  rounds: readonly (
    | readonly GrandPrixRoundResult[]
    | (ReadonlyMap<string, number> | null)
  )[],
  roundPoints: readonly number[] = [20, 18, 16, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
): GpSeasonRow[] {
  const rows = riderIds.map((riderId): GpSeasonRow => {
    const results = rounds.map((round) => {
      if (round instanceof Map) return round.get(riderId) ?? 17;
      if (!round) return 17;
      if (!Array.isArray(round)) return 17;
      const result = round.find((item: GrandPrixRoundResult) => item.riderId === riderId);
      return result?.place ?? 17;
    });
    const points = rounds.reduce((sum, _round, i) => {
      const place = results[i]!;
      return sum + (place >= 1 && place <= 16 ? roundPoints[place - 1]! : 0);
    }, 0);
    const wins = results.filter((place) => place === 1).length;
    const ridden = [...results].reverse().find((place) => place <= 16) ?? null;
    return { riderId, rank: 0, points, wins, lastRoundPlace: ridden, results };
  });
  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.wins - a.wins ||
      (a.lastRoundPlace ?? 17) - (b.lastRoundPlace ?? 17) ||
      a.riderId.localeCompare(b.riderId),
  );
  rows.forEach((row, i) => (row.rank = i + 1));
  return rows;
}
