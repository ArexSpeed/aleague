import { z } from "zod";

import type { Club } from "@/sports/speedway/data/schema";
import { CLUB_BY_REF, RIDERS } from "@/sports/speedway/data/season";
import { readSummaries } from "@/sports/speedway/sim/results-store";
import {
  computeRiderStats,
  emptyTelemetry,
  type RiderStats,
  type TeamStats,
} from "@/sports/speedway/sim/stats";
import { resolveLeagueStages } from "@/sports/speedway/sim/league/resolve";
import { leagueTable, type Zone } from "@/sports/speedway/sim/league/table";
import {
  leagueRiderSchema,
  leagueTeamSchema,
  type LeagueRider,
  type LeagueRiderWithSkills,
  type LeagueTeam,
  type RiderSkills,
} from "@/sports/speedway/types/league";

type RawRider = (typeof RIDERS)[number];

const LEAGUE_IDS = ["west-gold", "east-gold", "west-silver", "east-silver"];
const LEAGUE_IDS_BY_GROUP: Record<string, string | undefined> = {
  "gold-west": "west-gold",
  "gold-east": "east-gold",
  "silver-west": "west-silver",
  "silver-east": "east-silver",
};

function mapClubToLeagueTeam(club: Club, pos: number, zone: Zone, stats: TeamStats): LeagueTeam {
  return {
    id: club.id,
    name: club.name,
    subName: club.subName,
    short: club.short,
    color: club.color,
    colorGradient: "from-slate-500 to-slate-700",
    badgeIcon: club.icon,
    pos,
    zone,
    ...stats,
  };
}

/** League sub-filter id -> league id; "all-league" and anything unknown -> undefined (all leagues). */
export function resolveLeagueGroupId(group: string | undefined): string | undefined {
  if (!group) return undefined;
  return LEAGUE_IDS.includes(group) ? group : LEAGUE_IDS_BY_GROUP[group];
}

/** The leagues a sub-filter stands for: one league, or all four. */
export function resolveLeagueIds(group: string | undefined): string[] {
  const leagueId = resolveLeagueGroupId(group);
  return leagueId ? [leagueId] : LEAGUE_IDS;
}

export type LeagueTableGroup = { id: string; title: string | null; teams: LeagueTeam[] };

/**
 * API layer. Tables are calculated from the season's results (2 points for a win, 1 for a draw,
 * 1 bonus point for the better result over the two legs). Grouping and places: sim/league/table.ts.
 */
export async function getLeagueTables(group?: string): Promise<LeagueTableGroup[]> {
  const matches = await readSummaries();
  const stages = resolveLeagueStages(matches);

  return resolveLeagueIds(group).flatMap((leagueId) =>
    leagueTable(leagueId, matches, { stages }).map((table) => ({
      id: `${leagueId}-${table.id}`,
      title: table.title,
      teams: z
        .array(leagueTeamSchema)
        .parse(table.rows.map((r) => mapClubToLeagueTeam(r.club, r.pos, r.zone, r.stats))),
    })),
  );
}

export async function getLeagueTeams(group?: string): Promise<LeagueTeam[]> {
  return (await getLeagueTables(group)).flatMap((table) => table.teams);
}

/** `pos` is the place inside the club's own league, not inside all 48 clubs. */
export async function getLeagueTeam(id: string): Promise<LeagueTeam | null> {
  const club = CLUB_BY_REF.get(id);
  if (!club) return null;
  const teams = await getLeagueTeams(club.leagueId);
  return teams.find((team) => team.id === club.id) ?? null;
}

export function mapRawRiderToLeagueRider(raw: RawRider, stats?: RiderStats): LeagueRider {
  // A free agent (possible in a national squad) has no club.
  const club = CLUB_BY_REF.get(raw.clubId);
  const total = stats ?? { ...emptyTelemetry(), home: emptyTelemetry(), away: emptyTelemetry() };

  return {
    id: raw.id,
    pos: 0,
    name: `${raw.firstName} ${raw.lastName}`,
    firstName: raw.firstName,
    lastName: raw.lastName,
    role: "Rider",
    teamId: club?.id ?? "",
    teamName: club?.name ?? "",
    teamSubName: club?.subName ?? "",
    teamColor: club?.color ?? "#64748b",
    teamIcon: club?.icon ?? "",
    ...total,
  };
}

export function skillsOf(raw: RawRider): RiderSkills {
  return {
    strength: raw.strength,
    technique: raw.technique,
    fighting: raw.fighting,
    reflex: raw.reflex,
    condition: raw.condition,
  };
}

/** Adds what the Stats tabs need on top of a parsed league rider. `raws` must be in the same order. */
export function withSkills(riders: LeagueRider[], raws: readonly RawRider[]): LeagueRiderWithSkills[] {
  return riders.map((rider, index) => ({
    ...rider,
    age: raws[index]!.age,
    skills: skillsOf(raws[index]!),
  }));
}

export async function getTeamRiders(teamId: string): Promise<LeagueRider[]> {
  const clubId = CLUB_BY_REF.get(teamId)?.id;
  const stats = computeRiderStats(await readSummaries());
  const riders = RIDERS.filter((rider) => CLUB_BY_REF.get(rider.clubId)?.id === clubId).map((rider) =>
    mapRawRiderToLeagueRider(rider, stats.get(rider.id)),
  );
  return z.array(leagueRiderSchema).parse(riders);
}

export async function getLeagueRiders(group?: string): Promise<LeagueRiderWithSkills[]> {
  const leagueIds = resolveLeagueIds(group);
  const stats = computeRiderStats(await readSummaries());
  // A free agent has no club, so no league.
  const raws = RIDERS.filter((rider) => {
    const leagueId = CLUB_BY_REF.get(rider.clubId)?.leagueId;
    return leagueId !== undefined && leagueIds.includes(leagueId);
  });
  const riders = z.array(leagueRiderSchema).parse(raws.map((rider) => mapRawRiderToLeagueRider(rider, stats.get(rider.id))));
  return withSkills(riders, raws);
}
