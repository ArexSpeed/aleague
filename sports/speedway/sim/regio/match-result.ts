/**
 * Result of a Regio four-team match as the table needs it: per heat the two clubs that rode it, their points
 * and first places. Pure data, so the rules below work before the simulation exists (tests use made-up heats).
 * Only finished matches (all heats) belong here; the caller decides what "finished" means.
 */

export type RegioHeatClub = {
  clubId: string;
  /** Points of the club's two riders in the heat (3-2-1-0 per place). */
  points: number;
  /** Riders of the club that won the heat (0 or 1). */
  firstPlaces: number;
};

export type RegioHeatResult = { clubs: [RegioHeatClub, RegioHeatClub] };

export type RegioMatchResult = {
  fixtureId: string;
  group: number;
  /** r1-r6 or "final". */
  round: string;
  /** Clubs in the order of the fixture: [host, guest 1, guest 2, guest 3] = teams I-IV. */
  participants: readonly string[];
  heats: readonly RegioHeatResult[];
};

/** Match points of the group table for places 1-4. */
export const REGIO_MATCH_POINTS = [3, 2, 1, 0] as const;

export type RegioClassifiedClub = {
  clubId: string;
  /** 1-4 in the match. */
  place: number;
  /** Sum of the heat points of the club in the match. */
  points: number;
  /** 3-2-1-0 for the place. */
  matchPoints: number;
};

/** Items split into levels of equal key, the highest key first. */
export function levelsDesc<T>(items: readonly T[], key: (item: T) => number): T[][] {
  const sorted = [...items].sort((a, b) => key(b) - key(a));
  const levels: T[][] = [];
  for (const item of sorted) {
    const last = levels[levels.length - 1];
    if (last && key(last[0]!) === key(item)) last.push(item);
    else levels.push([item]);
  }
  return levels;
}

/**
 * Splits tied clubs by the points they scored in the heats they rode against each other.
 * Clubs still level after that are split again using only their own heats; a group that cannot be
 * split any further stays together (the caller applies the next rule to it). Highest first.
 */
export function splitByDirectHeats(
  tied: readonly string[],
  heats: readonly RegioHeatResult[],
): string[][] {
  if (tied.length < 2) return [[...tied]];

  const inTie = new Set(tied);
  const direct = new Map(tied.map((clubId) => [clubId, 0]));
  for (const { clubs } of heats) {
    const [a, b] = clubs;
    if (!inTie.has(a.clubId) || !inTie.has(b.clubId)) continue;
    direct.set(a.clubId, direct.get(a.clubId)! + a.points);
    direct.set(b.clubId, direct.get(b.clubId)! + b.points);
  }

  const levels = levelsDesc(tied, (clubId) => direct.get(clubId)!);
  if (levels.length === 1) return [[...tied]];
  return levels.flatMap((level) => (level.length > 1 ? splitByDirectHeats(level, heats) : [level]));
}

/** Orders clubs level on the main key: direct heats first, then `fallback` for those still level. */
export function orderTied(
  tied: readonly string[],
  heats: readonly RegioHeatResult[],
  fallback: (a: string, b: string) => number,
): string[] {
  return splitByDirectHeats(tied, heats).flatMap((level) =>
    level.length > 1 ? [...level].sort(fallback) : level,
  );
}

/**
 * Classification of a match: clubs by the sum of their heat points. A tie is decided by the heats the
 * tied clubs rode against each other, then by more first places of their riders, then by the order
 * of the fixture (host first).
 */
export function classifyRegioMatch(match: RegioMatchResult): RegioClassifiedClub[] {
  const totals = new Map(match.participants.map((id) => [id, { points: 0, firstPlaces: 0 }]));
  for (const { clubs } of match.heats) {
    for (const club of clubs) {
      const total = totals.get(club.clubId);
      if (!total) throw new Error(`${match.fixtureId}: club ${club.clubId} is not in the match`);
      total.points += club.points;
      total.firstPlaces += club.firstPlaces;
    }
  }

  const position = new Map(match.participants.map((id, i) => [id, i]));
  const fallback = (a: string, b: string) =>
    totals.get(b)!.firstPlaces - totals.get(a)!.firstPlaces || position.get(a)! - position.get(b)!;

  return levelsDesc(match.participants, (id) => totals.get(id)!.points)
    .flatMap((level) => (level.length > 1 ? orderTied(level, match.heats, fallback) : level))
    .map((clubId, i) => ({
      clubId,
      place: i + 1,
      points: totals.get(clubId)!.points,
      matchPoints: REGIO_MATCH_POINTS[i] ?? 0,
    }));
}
