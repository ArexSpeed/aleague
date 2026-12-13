import { classifyEvent, eventPlaces, getEventFormat } from "../../engine/v1/event";
import type { StoredTeamEvent } from "../../types/team-event";
import type { TournamentDef, TournamentRoundDef } from "../../types/tournaments";
import { drawGroups, resolveNextRound } from "../tournaments";

/** Groups of every round of a club tournament, worked out from the stored matches. Pure. */

export type TournamentStanding = { clubId: string; position: number; points: number };

export type ResolvedGroup = {
  fixtureId: string;
  number: number;
  /** Best ranked first (the first one hosts); null while the previous round is not finished. */
  clubIds: string[] | null;
  stored: StoredTeamEvent | null;
  /** Result of the finished match, best first; null before the last heat. */
  standings: TournamentStanding[] | null;
};

export type ThirdPlaced = { clubId: string; group: number; points: number };

export type ResolvedRound = {
  def: TournamentRoundDef;
  groups: ResolvedGroup[];
  /** Clubs going on to the next round; null until every match of this round is finished. */
  advancing: string[] | null;
  /** Clubs of `advancing` that came through from the wildcard place. */
  wildcards: string[];
  /** Clubs on the wildcard place in the finished matches, best first. */
  thirds: ThirdPlaced[];
};

export const tournamentFixtureId = (competition: string, round: string, group: number) =>
  round === "final" ? `${competition}-final` : `${competition}-${round}-${group}`;

export const roundSeed = (def: TournamentDef, roundId: string) =>
  def.seeds[roundId] ?? `${def.competition}-${roundId}`;

export function tournamentFixtureIds(def: TournamentDef): string[] {
  return def.rounds.flatMap((round) =>
    Array.from({ length: round.groupCount }, (_, i) =>
      tournamentFixtureId(def.competition, round.id, i + 1),
    ),
  );
}

export function matchStandings(
  matchFormat: string,
  stored: StoredTeamEvent,
): TournamentStanding[] | null {
  const format = getEventFormat(matchFormat);
  if (stored.heats.length < format.heats.length) return null;
  const table = classifyEvent(format, stored.heats);
  // Pairs: the extra heats decide places 1-4, the points are those of the table.
  return eventPlaces(format, stored.heats).order.map((team, i) => ({
    clubId: stored.nations[team]!,
    position: i + 1,
    points: table.find((row) => row.team === team)!.points,
  }));
}

export function resolveTournamentRounds(
  def: TournamentDef,
  ranking: readonly string[],
  events: ReadonlyMap<string, StoredTeamEvent>,
): ResolvedRound[] {
  if (!def.matchFormat) throw new Error(`${def.id} has no match format`);
  const rank = new Map(ranking.map((id, i) => [id, i]));
  const byRank = (a: string, b: string) => rank.get(a)! - rank.get(b)!;

  const rounds: ResolvedRound[] = [];
  let entrants: readonly string[] | null = ranking;

  for (const [index, round] of def.rounds.entries()) {
    const seed = roundSeed(def, round.id);
    const draw = !entrants
      ? null
      : index === 0
        ? drawGroups(entrants, round, seed)
        : resolveNextRound(entrants, round, ranking, seed);

    const groups = Array.from({ length: round.groupCount }, (_, i): ResolvedGroup => {
      const fixtureId = tournamentFixtureId(def.competition, round.id, i + 1);
      const stored = events.get(fixtureId) ?? null;
      // A started match keeps the clubs it was started with.
      const clubIds = stored?.nations ?? draw?.[i]?.clubIds ?? null;
      return {
        fixtureId,
        number: i + 1,
        clubIds: clubIds ? [...clubIds].sort(byRank) : null,
        stored,
        standings: stored ? matchStandings(def.matchFormat!, stored) : null,
      };
    });

    const thirds: ThirdPlaced[] = round.wildcard
      ? groups
          .flatMap((group) => {
            const row = group.standings?.[round.wildcard!.groupRank - 1];
            return row ? [{ clubId: row.clubId, group: group.number, points: row.points }] : [];
          })
          .sort((a, b) => b.points - a.points || byRank(a.clubId, b.clubId))
      : [];

    const complete = groups.every((group) => group.standings);
    const wildcards =
      complete && round.wildcard
        ? thirds.slice(0, round.wildcard.count).map((row) => row.clubId)
        : [];
    const advancing = complete
      ? [
          ...groups.flatMap((group) =>
            group.standings!.slice(0, round.advancePerGroup).map((row) => row.clubId),
          ),
          ...wildcards,
        ]
      : null;

    rounds.push({ def: round, groups, advancing, wildcards, thirds });
    entrants = advancing;
  }

  return rounds;
}
