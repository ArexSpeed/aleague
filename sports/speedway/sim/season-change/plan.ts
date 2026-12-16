import type { SeasonArchive } from "../archive/types";
import { carryOverOf, previousRankKeys, type CarryOver } from "./carry-over";
import { dealGroups } from "./groups";
import {
  applyMovement,
  computeMovement,
  type ClubMove,
  type ClubPlacing,
  type MovementRule,
} from "./movement";
import { progressRiders, type ProgressionRider } from "./progression";

export type PlanLeague = {
  id: string;
  level: number;
  groups: { id: string; size: number }[];
};

export type PlanInput<C extends ClubPlacing, R extends ProgressionRider> = {
  archive: SeasonArchive;
  leagues: readonly PlanLeague[];
  movement: readonly MovementRule[];
  clubs: readonly C[];
  riders: readonly R[];
  progressionSeed: string;
};

export type SeasonPlan<C extends ClubPlacing, R extends ProgressionRider> = {
  moves: ClubMove[];
  clubs: C[];
  riders: R[];
  carryOver: CarryOver;
  clubRanking: string[];
};

export function planNextSeason<C extends ClubPlacing, R extends ProgressionRider>(
  input: PlanInput<C, R>,
): SeasonPlan<C, R> {
  const { archive, leagues, movement, clubs, riders, progressionSeed } = input;
  const levelOf = (leagueId: string) => leagues.find((l) => l.id === leagueId)?.level ?? 0;

  const moves = computeMovement(archive, movement, clubs);
  const moved = applyMovement(clubs, moves);

  const keys = previousRankKeys(archive, clubs, levelOf);
  const key = (clubId: string) => keys.get(clubId)!;
  const leagueOrder = new Map(leagues.map((league, i) => [league.id, i]));
  const oldLeagueOrder = new Map(
    clubs.map((club) => [club.id, leagueOrder.get(club.leagueId) ?? 0]),
  );
  const byRank = (a: { id: string }, b: { id: string }) =>
    key(a.id) - key(b.id) ||
    oldLeagueOrder.get(a.id)! - oldLeagueOrder.get(b.id)! ||
    a.id.localeCompare(b.id);

  const groupOf = new Map<string, string>();
  for (const league of leagues.filter((l) => l.groups.length > 1)) {
    const members = moved.filter((club) => club.leagueId === league.id).sort(byRank);
    for (const [clubId, group] of dealGroups(
      members.map((club) => club.id),
      league.groups,
    )) {
      groupOf.set(clubId, group);
    }
  }

  const nextClubs = moved
    .map((club) => ({ ...club, group: groupOf.get(club.id) }))
    .sort(
      (a, b) =>
        (leagueOrder.get(a.leagueId) ?? 0) - (leagueOrder.get(b.leagueId) ?? 0) || byRank(a, b),
    );

  return {
    moves,
    clubs: nextClubs,
    riders: progressRiders(riders, progressionSeed),
    carryOver: carryOverOf(archive),
    clubRanking: [...clubs].sort(byRank).map((club) => club.id),
  };
}
