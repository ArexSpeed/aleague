/** Ids of the club tournament matches (Fours and Pairs). Client-safe: no data imports. */

export type ParsedTournamentFixtureId = {
  competition: "fours" | "pairs";
  round: "r1" | "r2" | "sf" | "final";
  group: number;
};

const TOURNAMENT_ID = /^tournaments-(fours|pairs)-(?:(r1|r2|sf)-(\d+)|final)$/;

export function parseTournamentFixtureId(id: string): ParsedTournamentFixtureId | null {
  const match = TOURNAMENT_ID.exec(id);
  if (!match) return null;
  const [, competition, round, group] = match;
  return {
    competition: competition as ParsedTournamentFixtureId["competition"],
    round: (round ?? "final") as ParsedTournamentFixtureId["round"],
    group: Number(group ?? 1),
  };
}
