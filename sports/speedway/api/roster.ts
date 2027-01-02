import { z } from "zod";

import {
  clubSchema,
  nationSchema,
  riderSchema,
  type Club,
  type Nation,
  type RiderRaw,
} from "@/sports/speedway/data/schema";
import { CURRENT_SEASON_ID, SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import { readSummaries } from "@/sports/speedway/sim/results-store";
import { computeRiderStats, emptyTelemetry } from "@/sports/speedway/sim/stats";
import {
  FREE_AGENTS_ID,
  type Roster,
  type RosterRider,
  type RosterRiderWithStats,
  type RosterTeamOption,
} from "@/sports/speedway/types/roster";
import { getSeasonRiders } from "./history-store";

const FREE_AGENT_COLOR = "#64748b";

/** Nations of the season, for the rider form. */
export function getNationOptions(
  season: SeasonId = CURRENT_SEASON_ID,
): { code: string; name: string }[] {
  return loadSeason(season)
    .nations.map((nation) => ({ code: nation.code, name: nation.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** "season-2" -> "Season 2". */
export function seasonLabel(season: SeasonId): string {
  return `Season ${season.replace("season-", "")}`;
}

type SeasonData = {
  clubs: Club[];
  nations: Nation[];
  riders: RiderRaw[];
  /** Club by id or by 3-letter short code (riders.json uses either). */
  clubByRef: Map<string, Club>;
};

const cache = new WeakMap<object, SeasonData>();

/** Reads one season's JSON files (not only the current one), validated once. */
function loadSeason(season: SeasonId): SeasonData {
  const files = SEASON_FILES[season]!;
  const cached = cache.get(files);
  if (cached) return cached;

  const clubs = z.array(clubSchema).parse(files.clubs);
  const data: SeasonData = {
    clubs,
    nations: z.array(nationSchema).parse(files.nations),
    riders: z.array(riderSchema).parse(files.riders),
    clubByRef: new Map(
      clubs.flatMap((club): [string, Club][] => [
        [club.id, club],
        [club.short, club],
      ]),
    ),
  };
  cache.set(files, data);
  return data;
}

/** Free agents, then clubs A-Z, then nations A-Z. */
export function getRosterOptions(season: SeasonId = CURRENT_SEASON_ID): RosterTeamOption[] {
  const { clubs, nations } = loadSeason(season);
  const byName = <T extends { label: string }>(a: T, b: T) => a.label.localeCompare(b.label);

  return [
    { id: FREE_AGENTS_ID, label: "Free Agents", kind: "free-agents" },
    ...clubs
      .map((club): RosterTeamOption => ({ id: club.id, label: club.fullName, kind: "club" }))
      .sort(byName),
    ...nations
      .map((nation): RosterTeamOption => ({
        id: nation.id,
        label: `${nation.name} (Nation)`,
        kind: "nation",
      }))
      .sort(byName),
  ];
}

/** The requested team if the season has it, otherwise the first club of the list. */
export function resolveRosterTeam(
  options: readonly RosterTeamOption[],
  teamId: string | undefined,
): string {
  const found = options.find((option) => option.id === teamId);
  return (found ?? options.find((option) => option.kind === "club") ?? options[0]!).id;
}

function toRosterRider(raw: RiderRaw, club: Club | undefined): RosterRider {
  return {
    id: raw.id,
    firstName: raw.firstName,
    lastName: raw.lastName,
    age: raw.age,
    skills: {
      strength: raw.strength,
      technique: raw.technique,
      fighting: raw.fighting,
      reflex: raw.reflex,
      condition: raw.condition,
    },
    nation: raw.nation ?? "",
    clubId: club?.id ?? "",
    teamColor: club?.color ?? FREE_AGENT_COLOR,
    teamIcon: club?.icon ?? "–",
  };
}

/**
 * Riders of a club, a nation or the free agents in the given season.
 * Club: riders.json `clubId` (id or short code). Nation: riders.json `nation` equals the nation code.
 * Free agents: riders without a club of that season.
 */
export async function getRoster(season: SeasonId, teamId: string | undefined): Promise<Roster> {
  const data = loadSeason(season);
  const resolved = resolveRosterTeam(getRosterOptions(season), teamId);
  const clubOf = (raw: RiderRaw) => data.clubByRef.get(raw.clubId);
  const riders = await getSeasonRiders(season, data.riders);

  const selectedNation = data.nations.find((nation) => nation.id === resolved);
  const raws =
    resolved === FREE_AGENTS_ID
      ? riders.filter((raw) => !clubOf(raw))
      : selectedNation
        ? riders.filter((raw) => raw.nation === selectedNation.code)
        : riders.filter((raw) => clubOf(raw)?.id === resolved);

  return { teamId: resolved, riders: raws.map((raw) => toRosterRider(raw, clubOf(raw))) };
}

/** Clubs of a season and all its riders (as `getRoster`), with club ids normalised. */
export async function getSeasonSquads(
  season: SeasonId,
): Promise<{ clubs: Club[]; riders: RosterRider[] }> {
  const data = loadSeason(season);
  const riders = await getSeasonRiders(season, data.riders);
  return {
    clubs: data.clubs,
    riders: riders.map((raw) => toRosterRider(raw, data.clubByRef.get(raw.clubId))),
  };
}

export type SeasonRiderView = RosterRider & {
  /** Full club name, null = free agent. */
  clubName: string | null;
  nationName: string;
};

/** One rider as he was (age, club, skills) in the given season; null = not in that season. */
export async function getSeasonRider(
  season: SeasonId,
  riderId: string,
): Promise<SeasonRiderView | null> {
  const data = loadSeason(season);
  const riders = await getSeasonRiders(season, data.riders);
  const raw = riders.find((rider) => rider.id === riderId);
  if (!raw) return null;
  const club = data.clubByRef.get(raw.clubId);
  return {
    ...toRosterRider(raw, club),
    clubName: club?.fullName ?? null,
    nationName: data.nations.find((nation) => nation.code === raw.nation)?.name ?? raw.nation ?? "",
  };
}

/**
 * Adds the league statistics of the season to roster rows (club leagues only, like League > Stats).
 * Match ids and rider ids are the same in every season, so the summaries of any season fit.
 * A rider without a played league heat gets zeros.
 */
export async function withLeagueStats(
  season: SeasonId,
  riders: RosterRider[],
): Promise<RosterRiderWithStats[]> {
  const stats = computeRiderStats(await readSummaries(season));
  return riders.map((rider) => ({
    ...rider,
    ...(stats.get(rider.id) ?? {
      ...emptyTelemetry(),
      home: emptyTelemetry(),
      away: emptyTelemetry(),
    }),
  }));
}
