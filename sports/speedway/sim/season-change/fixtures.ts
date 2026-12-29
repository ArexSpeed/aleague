import type { Fixture } from "../../data/schema";
import { doubleRoundRobin, mergeGroups, weekOf } from "../schedule";

export type ScheduleLeague = {
  id: string;
  stages: { id: string; groups: { id: string; size: number }[] }[];
};

/** Regular stage of every league (double round robin). Regional leagues are not built any more. */
export function buildLeagueFixtures(
  leagues: readonly ScheduleLeague[],
  clubs: readonly { id: string; leagueId: string; group?: string }[],
  regionalEvery: number,
): Fixture[] {
  return leagues.flatMap((league) => {
    const stage = league.stages[0]!;
    const members = clubs.filter((club) => club.leagueId === league.id);
    const groups = stage.groups.map((group) => {
      const teamIds = members
        .filter((club) => stage.groups.length === 1 || club.group === group.id)
        .map((club) => club.id);
      if (teamIds.length !== group.size) {
        throw new Error(`${league.id}/${group.id}: ${teamIds.length} clubs, not ${group.size}`);
      }
      return { id: group.id, teamIds };
    });

    return mergeGroups(groups.map((group) => doubleRoundRobin(group.teamIds))).flatMap((round, k) =>
      round.map((pair, i) => ({
        id: `${league.id}-${stage.id}-${String(k + 1).padStart(2, "0")}-${i + 1}`,
        competitionId: league.id,
        stage: stage.id,
        group: groups.find((group) => group.teamIds.includes(pair.home))!.id,
        matchday: k + 1,
        // Same calendar as before: the weeks of the old regional leagues stay free.
        week: weekOf("league", k + 1, regionalEvery),
        homeId: pair.home,
        awayId: pair.away,
      })),
    );
  });
}
