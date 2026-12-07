import { CLUBS, LEAGUE_FINAL_FIXTURES, LEAGUE_SEASON } from "@/sports/speedway/data/season";
import type { Club, Fixture } from "@/sports/speedway/data/schema";

import type { StoredMatch } from "../results-store";
import { compareTable } from "../standings";
import { computeTeamStats, emptyTeamStats, type TeamStats } from "../stats";
import { resolveLeagueStages, type LeagueStages } from "./resolve";

export type Carry = "all" | "head-to-head" | "none";
export type Zone = "promotion" | "relegation" | "none";

export type TableRow = { club: Club; pos: number; zone: Zone; stats: TeamStats };
/** `title` is null when the league has one table. */
export type TableGroup = { id: string; title: string | null; rows: TableRow[] };

const GROUP_TITLES: Record<string, string> = {
  A: "Group A",
  B: "Group B",
  champions: "Championship",
  promotion: "Promotion",
  relegation: "Relegation",
};

function zoneOf(leagueId: string, pos: number): Zone {
  const move = LEAGUE_SEASON.movement.find(
    (m) => m.from === leagueId && pos >= m.ranks[0] && pos <= m.ranks[1],
  );
  if (!move) return "none";
  const levelOf = (id: string) => LEAGUE_SEASON.competitions.find((c) => c.id === id)?.level ?? 0;
  return levelOf(move.to) < levelOf(leagueId) ? "promotion" : "relegation";
}

function rank(clubs: Club[], stats: Map<string, TeamStats>) {
  return clubs
    .map((club) => ({ club, stats: stats.get(club.id) ?? emptyTeamStats() }))
    .sort((a, b) => compareTable(a.stats, b.stats) || a.club.id.localeCompare(b.club.id));
}

/**
 * The current table(s) of one league: the regular stage (one table, or Group A / B),
 * and once it is complete the final groups, with places counted through them.
 */
export function leagueTable(
  leagueId: string,
  matches: Record<string, StoredMatch>,
  options: { stages?: LeagueStages; carry?: Carry } = {},
): TableGroup[] {
  const league = LEAGUE_SEASON.competitions.find((c) => c.id === leagueId);
  if (!league) return [];

  const clubs = CLUBS.filter((c) => c.leagueId === leagueId);
  const stages = options.stages ?? resolveLeagueStages(matches);
  const split = league.stages.find((s) => s.type === "split");

  if (split && stages.finals.get(leagueId)?.status === "ready") {
    const groupOf = new Map<string, string>();
    for (const fixture of LEAGUE_FINAL_FIXTURES) {
      const pair = stages.participants.get(fixture.id);
      if (fixture.competitionId !== leagueId || !pair) continue;
      groupOf.set(pair.homeId, fixture.group);
      groupOf.set(pair.awayId, fixture.group);
    }

    const carry = options.carry ?? split.carry;
    const counts = (f: Fixture) => {
      if (f.competitionId !== leagueId) return false;
      if (f.stage === split.id) return true;
      if (f.stage !== split.from || carry === "none") return false;
      return carry === "all" || groupOf.get(f.homeId) === groupOf.get(f.awayId);
    };
    const stats = computeTeamStats(matches, counts);

    let place = 0;
    return split.groups.map((group) => ({
      id: group.id,
      title: GROUP_TITLES[group.id] ?? group.id,
      rows: rank(
        clubs.filter((c) => groupOf.get(c.id) === group.id),
        stats,
      ).map((row) => {
        place++;
        return { ...row, pos: place, zone: zoneOf(leagueId, place) };
      }),
    }));
  }

  const regular = league.stages.find((s) => s.type === "double-round-robin");
  if (!regular) return [];
  const stats = computeTeamStats(
    matches,
    (f) => f.competitionId === leagueId && f.stage === regular.id,
  );
  const single = regular.groups.length === 1;

  return regular.groups.map((group) => ({
    id: group.id,
    title: single ? null : (GROUP_TITLES[group.id] ?? group.id),
    rows: rank(single ? clubs : clubs.filter((c) => c.group === group.id), stats).map(
      (row, index) => ({
        ...row,
        pos: index + 1,
        // Places inside Group A / B are not league places, so they have no zone yet.
        zone: single ? zoneOf(leagueId, index + 1) : ("none" as const),
      }),
    ),
  }));
}
