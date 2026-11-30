import { classifyRegioMatch, levelsDesc, orderTied, type RegioMatchResult } from "./match-result";

export type RegioTableInput = {
  clubId: string;
  /** Last tie-break, the lower the higher: club number in the group, or the position in the club ranking. */
  order: number;
};

export type RegioTableRow = {
  clubId: string;
  /** 1..N, also before any result. */
  place: number;
  /** Matches played. */
  games: number;
  /** 3-2-1-0 for the place in each match. */
  matchPoints: number;
  /** Sum of the heat points of the club in the group. */
  heatPoints: number;
};

/**
 * Table of one group from its finished matches (final excluded). Order: match points, then the points
 * of the tied clubs in the heats they rode against each other (all matches of the group, repeated for
 * clubs still level), then all heat points in the group, then `order`.
 * With no match played the rows follow `order`.
 */
export function rankRegioGroup(
  clubs: readonly RegioTableInput[],
  matches: readonly RegioMatchResult[],
): RegioTableRow[] {
  const stats = new Map(
    clubs.map((club) => [club.clubId, { games: 0, matchPoints: 0, heatPoints: 0 }]),
  );

  for (const match of matches) {
    for (const row of classifyRegioMatch(match)) {
      const stat = stats.get(row.clubId);
      if (!stat) throw new Error(`${match.fixtureId}: club ${row.clubId} is not in the group`);
      stat.games += 1;
      stat.matchPoints += row.matchPoints;
      stat.heatPoints += row.points;
    }
  }

  const order = new Map(clubs.map((club) => [club.clubId, club.order]));
  const heats = matches.flatMap((match) => match.heats);
  const fallback = (a: string, b: string) =>
    stats.get(b)!.heatPoints - stats.get(a)!.heatPoints || order.get(a)! - order.get(b)!;

  return levelsDesc(
    clubs.map((club) => club.clubId),
    (id) => stats.get(id)!.matchPoints,
  )
    .flatMap((level) => (level.length > 1 ? orderTied(level, heats, fallback) : level))
    .map((clubId, i) => ({ clubId, place: i + 1, ...stats.get(clubId)! }));
}
