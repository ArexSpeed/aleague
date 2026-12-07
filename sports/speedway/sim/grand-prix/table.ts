import { GP_ROUND_POINTS } from "@/sports/speedway/data/grand-prix";

export type GrandPrixRoundResult = {
  riderId: string;
  place: number;
};

export type GrandPrixStanding = {
  riderId: string;
  rank: number;
  points: number;
  wins: number;
  lastRoundPlace: number | null;
  results: number[];
};

export function gpSeasonTable(
  riderIds: readonly string[],
  rounds: readonly (readonly GrandPrixRoundResult[] | null)[],
): GrandPrixStanding[] {
  const rows = riderIds.map((riderId) => {
    const results: number[] = [];
    let wins = 0;
    for (const round of rounds) {
      const result = round?.find((item) => item.riderId === riderId);
      results.push(result?.place ?? 17);
      if (result?.place === 1) wins++;
    }
    const completed = rounds.filter((round, i) => round !== null && results[i] <= 16).length;
    const points = results.reduce((sum, place, i) => {
      if (!rounds[i]) return sum;
      return sum + (place >= 1 && place <= 16 ? GP_ROUND_POINTS[place - 1]! : 0);
    }, 0);
    const lastResult = [...results].reverse().find((place) => place <= 16) ?? null;
    return { riderId, rank: 0, points, wins, lastRoundPlace: lastResult, results, completed };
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
