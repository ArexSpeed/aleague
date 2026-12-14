import {
  CLUBS,
  LEAGUE_FINAL_FIXTURES,
  REGIO_DEFINITION,
  REGIO_GROUPS,
  SEASON_FIXTURES,
  SUPERCUP_DEFINITION,
} from "@/sports/speedway/data/season";

import { getCupRuntime } from "../cup/resolve-fixture";
import type { CupState } from "../cup/resolve";
import { resolveLeagueStages } from "../league/resolve";
import { leagueTable } from "../league/table";
import { regioFinalWinner } from "../regio/final";
import { loadRegioResults } from "../regio/load";
import type { StoredMatch } from "../results-store";
import { isFinished } from "../stats";
import { loadTournament } from "../tournament/load";
import type { QualificationInputs, SourceValue } from "./field";

/** Reads the results of every competition that sends clubs to the SuperCup. */

const LEAGUES = ["east-gold", "west-gold", "east-silver", "west-silver"];

/** Final tables of the finished leagues (every match, final stage included). */
function leagueTables(matches: Record<string, StoredMatch>): QualificationInputs["leagues"] {
  const stages = resolveLeagueStages(matches);
  return Object.fromEntries(
    LEAGUES.map((leagueId) => {
      const finished = [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES]
        .filter((f) => f.competitionId === leagueId)
        .every((f) => matches[f.id] && isFinished(matches[f.id]!));
      const table = finished
        ? leagueTable(leagueId, matches, { stages }).flatMap((group) =>
            group.rows.map((row) => row.club.id),
          )
        : undefined;
      return [leagueId, table];
    }),
  );
}

/** Winner and loser of the matches for places 1-2 and 3-4. */
function cupPlaces(state: CupState): QualificationInputs["cup"] {
  const pairFor = (from: number) => {
    for (const { groups } of state.rounds) {
      for (const group of groups) {
        const range = group.plan.range;
        if (group.status === "ready" && range?.from === from && range.to === from + 1) {
          return group.pairs[0]?.result;
        }
      }
    }
    return undefined;
  };
  const top = pairFor(1);
  const third = pairFor(3);
  return [
    top?.winner ?? undefined,
    top?.loser ?? undefined,
    third?.winner ?? undefined,
    third?.loser ?? undefined,
  ];
}

/**
 * Temporary order of all clubs until the club ranking exists: Gold before Silver, then the league
 * position, East before West. Leagues that are not finished use their current table. TODO: club ranking.
 */
export function temporaryRanking(matches: Record<string, StoredMatch>): string[] {
  const stages = resolveLeagueStages(matches);
  const tableOf = (leagueId: string) =>
    leagueTable(leagueId, matches, { stages }).flatMap((group) =>
      group.rows.map((row) => row.club.id),
    );
  const interleave = (east: string[], west: string[]) =>
    Array.from({ length: Math.max(east.length, west.length) }, (_, i) => [east[i], west[i]])
      .flat()
      .filter((id): id is string => Boolean(id));

  return [
    ...interleave(tableOf("east-gold"), tableOf("west-gold")),
    ...interleave(tableOf("east-silver"), tableOf("west-silver")),
  ];
}

async function regioWinners(): Promise<SourceValue[]> {
  const results = await loadRegioResults();
  return REGIO_GROUPS.map(
    (group) =>
      regioFinalWinner(
        results.find(
          (match) => match.group === group.number && match.round === REGIO_DEFINITION.final.id,
        ),
      ) ?? undefined,
  );
}

async function tournamentWinner(competition: "pairs" | "fours"): Promise<SourceValue> {
  const state = await loadTournament(competition);
  return state?.rounds.at(-1)?.groups[0]?.standings?.[0]?.clubId;
}

export async function loadQualificationInputs(
  matches: Record<string, StoredMatch>,
): Promise<QualificationInputs> {
  const [cup, regio, pairs, fours] = await Promise.all([
    getCupRuntime(),
    regioWinners(),
    tournamentWinner("pairs"),
    tournamentWinner("fours"),
  ]);
  const { defender } = SUPERCUP_DEFINITION;
  return {
    leagues: leagueTables(matches),
    defender: defender && CLUBS.some((club) => club.id === defender) ? defender : null,
    cup: cupPlaces(cup.state),
    regio,
    pairs,
    fours,
    ranking: temporaryRanking(matches),
  };
}
