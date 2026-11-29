/** Places a club still fights for, e.g. 5–16 after dropping out in Semifinals of Fours. */
export type PlaceRange = { from: number; to: number };

export type TournamentsTableInput = {
  clubId: string;
  /** Null = no round played yet. */
  range: PlaceRange | null;
  /** Position in the club ranking (0 = top seed), the last tie-break. */
  seed: number;
  games: number;
  /** Heat points in the tournament matches. */
  points: number;
};

export type TournamentsTableRow = {
  /** Final place, or the provisional one inside the range (from + index). Null before the first round is played. */
  place: number | null;
  /** The range has a single place, so it is final. */
  decided: boolean;
  /** "5–16" for a range still open, "" otherwise. */
  rangeLabel: string;
};

/**
 * Tournament table: ranges ordered by their places, inside a range by heat points, then club ranking.
 * Tie-break rules of the tournaments are still open; the club ranking keeps the order stable.
 */
export function rankTournamentsTable<T extends TournamentsTableInput>(
  inputs: readonly T[],
): (T & TournamentsTableRow)[] {
  const sorted = [...inputs].sort(
    (a, b) =>
      (a.range?.from ?? Infinity) - (b.range?.from ?? Infinity) ||
      (a.range?.to ?? Infinity) - (b.range?.to ?? Infinity) ||
      b.points - a.points ||
      a.seed - b.seed,
  );

  const inRange = new Map<string, number>();
  return sorted.map((row) => {
    if (!row.range) return { ...row, place: null, decided: false, rangeLabel: "" };

    const key = `${row.range.from}–${row.range.to}`;
    const index = inRange.get(key) ?? 0;
    inRange.set(key, index + 1);

    const decided = row.range.from === row.range.to;
    return { ...row, place: row.range.from + index, decided, rangeLabel: decided ? "" : key };
  });
}
