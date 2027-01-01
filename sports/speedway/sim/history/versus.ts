/** Head-to-head of two clubs or two nations. Pure: no I/O. */

import type { PastMatch, PastStage } from "./types";

export type HeadToHead = {
  winsA: number;
  draws: number;
  winsB: number;
  /** Heat points of the direct matches. */
  pointsA: number;
  pointsB: number;
  /** Newest season first. */
  matches: PastMatch[];
};

export function headToHead(matches: readonly PastMatch[], a: string, b: string): HeadToHead {
  const result: HeadToHead = { winsA: 0, draws: 0, winsB: 0, pointsA: 0, pointsB: 0, matches: [] };
  for (const match of matches) {
    const aHome = match.homeId === a && match.awayId === b;
    if (!aHome && !(match.homeId === b && match.awayId === a)) continue;
    const forA = aHome ? match.homeScore : match.awayScore;
    const forB = aHome ? match.awayScore : match.homeScore;
    result.pointsA += forA;
    result.pointsB += forB;
    if (forA > forB) result.winsA += 1;
    else if (forB > forA) result.winsB += 1;
    else result.draws += 1;
    result.matches.push(match);
  }
  result.matches.sort((x, y) => Number(y.season) - Number(x.season));
  return result;
}

export type Meeting = {
  season: string;
  competitionId: string;
  stageId: string;
  a: { position: number; points: number };
  b: { position: number; points: number };
};

/** Tournament heats in which both took part. They do not count into the record of the direct matches. */
export function meetings(stages: readonly PastStage[], a: string, b: string): Meeting[] {
  return stages
    .flatMap((stage) => {
      const rowA = stage.rows.find((row) => row.teamId === a);
      const rowB = stage.rows.find((row) => row.teamId === b);
      if (!rowA || !rowB) return [];
      return [
        {
          season: stage.season,
          competitionId: stage.competitionId,
          stageId: stage.id,
          a: { position: rowA.position, points: rowA.points },
          b: { position: rowB.position, points: rowB.points },
        },
      ];
    })
    .sort((x, y) => Number(y.season) - Number(x.season));
}
