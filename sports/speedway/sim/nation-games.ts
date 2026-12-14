import { NATION_GAMES_FIXTURES } from "@/sports/speedway/data/season";
import { matchScore } from "@/sports/speedway/engine/v1";

import type { StoredMatch } from "./results-store";
import { compareTable } from "./standings";
import { computeTeamStats, emptyTeamStats, isFinished, type TeamStats } from "./stats";

/**
 * Nation Games: two groups (single round robin), semi-finals, third place match and final. Pure.
 * The group of a nation comes from nation-games.json (manual seeding, see docs/competitions/nations.md);
 * the knockout pairs come from the results. TODO: seed the groups from the nation-league table.
 */

export const NATION_GAMES_TAG = "nation-games";
export const NATION_GAMES_GROUPS = ["A", "B"] as const;
export type NationGamesGroup = (typeof NATION_GAMES_GROUPS)[number];

export type NationGroupRow = TeamStats & { code: string; pos: number };
type Pair = { homeId: string; awayId: string };

export type NationGamesState = {
  tables: Record<NationGamesGroup, NationGroupRow[]>;
  /** Both nations of every match that is known: the groups from the data, the knockout from results. */
  participants: Map<string, Pair>;
};

export const isNationGamesKnockout = (fixtureId: string) =>
  fixtureId.startsWith(`${NATION_GAMES_TAG}-`) &&
  !fixtureId.startsWith(`${NATION_GAMES_TAG}-group-`);

const groupFixtures = (group: NationGamesGroup) =>
  NATION_GAMES_FIXTURES.filter((f) => f.stage === "regular" && f.group === group);

function groupTable(group: NationGamesGroup, stats: Map<string, TeamStats>): NationGroupRow[] {
  const codes = new Set(groupFixtures(group).flatMap((f) => [f.homeId, f.awayId]));
  return [...codes]
    .map((code) => ({ code, ...(stats.get(code) ?? emptyTeamStats()) }))
    .sort((a, b) => compareTable(a, b) || a.code.localeCompare(b.code))
    .map((row, index) => ({ ...row, pos: index + 1 }));
}

/**
 * Winner and loser of a knockout match, null while it is not finished. On a draw the home side goes on
 * (in a semi-final: the group winner). TODO: run-off heat.
 */
function outcome(pair: Pair | undefined, match: StoredMatch | undefined) {
  if (!pair || !match || !isFinished(match)) return null;
  const score = matchScore(match.heats);
  return score.away > score.home
    ? { winner: pair.awayId, loser: pair.homeId }
    : { winner: pair.homeId, loser: pair.awayId };
}

export function resolveNationGames(matches: Record<string, StoredMatch>): NationGamesState {
  const stats = computeTeamStats(
    matches,
    (f) => f.competitionId === NATION_GAMES_TAG && f.stage === "regular",
  );
  const tables = { A: groupTable("A", stats), B: groupTable("B", stats) };

  const participants = new Map<string, Pair>();
  for (const f of NATION_GAMES_FIXTURES) {
    if (f.homeId && f.awayId) participants.set(f.id, { homeId: f.homeId, awayId: f.awayId });
  }

  // A started match keeps the nations it was created with.
  const put = (id: string, homeId: string, awayId: string) => {
    const started = matches[id];
    participants.set(
      id,
      started?.homeId && started.awayId
        ? { homeId: started.homeId, awayId: started.awayId }
        : { homeId, awayId },
    );
  };

  const groupsFinished = NATION_GAMES_GROUPS.every((group) =>
    groupFixtures(group).every((f) => matches[f.id] && isFinished(matches[f.id]!)),
  );
  if (!groupsFinished) return { tables, participants };

  const [a1, a2] = tables.A;
  const [b1, b2] = tables.B;
  const semi1 = `${NATION_GAMES_TAG}-semi-1`;
  const semi2 = `${NATION_GAMES_TAG}-semi-2`;
  put(semi1, a1!.code, b2!.code);
  put(semi2, b1!.code, a2!.code);

  const first = outcome(participants.get(semi1), matches[semi1]);
  const second = outcome(participants.get(semi2), matches[semi2]);
  if (first && second) {
    put(`${NATION_GAMES_TAG}-third`, first.loser, second.loser);
    put(`${NATION_GAMES_TAG}-final`, first.winner, second.winner);
  }
  return { tables, participants };
}
