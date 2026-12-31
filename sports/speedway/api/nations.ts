import { z } from "zod";

import {
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";
import { squadKindOf } from "@/sports/speedway/sim/national-squad";
import { getSquad } from "@/sports/speedway/sim/national-squad-store";
import { scoreOf } from "@/sports/speedway/sim/match-summary";
import { resolveNationGames, type NationGroupRow } from "@/sports/speedway/sim/nation-games";
import { participantOf } from "@/sports/speedway/sim/participants";
import { readSummaries } from "@/sports/speedway/sim/results-store";
import { compareTable } from "@/sports/speedway/sim/standings";
import {
  computeRiderStats,
  computeTeamStats,
  emptyTeamStats,
  isFinished,
} from "@/sports/speedway/sim/stats";
import {
  leagueRiderSchema,
  leagueTeamSchema,
  type LeagueRiderWithSkills,
  type LeagueTeam,
} from "@/sports/speedway/types/league";
import { mapRawRiderToLeagueRider, withSkills } from "./league";
import {
  fixtureWithTeamsSchema,
  type FixtureWithTeams,
  type TeamRef,
} from "@/sports/speedway/types/fixtures";
import { seasonMap } from "@/sports/speedway/data/current-season";

const NATION_IDS = new Set(["ARK", "ARV", "CEL", "COS", "GOT", "MON", "RIV", "ROT"]);
const KICKOFF_TIMES = ["16:30", "17:00", "18:00", "19:30"];
const FIRST_WEEK = Date.UTC(2026, 10, 8);

type NationTag = "nation-league" | "nation-junior";

/** The table of one Nations competition: its own tag only (nation-league and nation-junior never mix). */
async function nationTeams(tag: NationTag): Promise<LeagueTeam[]> {
  const stats = computeTeamStats(await readSummaries(), (f) => f.competitionId === tag);
  const teams = NATIONS.filter((nation) => NATION_IDS.has(nation.code))
    .map((nation) => ({ nation, stats: stats.get(nation.code) ?? emptyTeamStats() }))
    .sort((a, b) => compareTable(a.stats, b.stats) || a.nation.code.localeCompare(b.nation.code));

  return z.array(leagueTeamSchema).parse(
    teams.map(({ nation, stats: s }, index) => ({
      id: nation.code,
      name: nation.name,
      subName: "",
      short: nation.code,
      color: nation.color,
      colorGradient: "from-slate-500 to-slate-700",
      badgeIcon: nation.code,
      pos: index + 1,
      ...s,
    })),
  );
}

/**
 * Stats tab of Nation League / Junior: numbers from the matches of that competition only.
 * Listed are the national squads (zeros before the first match) and anyone who has already ridden.
 * The "team" of a rider is his nation.
 */
export async function getNationStatsView(tag: NationTag): Promise<LeagueRiderWithSkills[]> {
  const stats = computeRiderStats(await readSummaries(), (f) => f.competitionId === tag);
  const nations = NATIONS.filter((nation) => NATION_IDS.has(nation.code));
  const squads = await Promise.all(nations.map((n) => getSquad(n.code, squadKindOf(tag))));
  const listed = new Set([...squads.flatMap((squad) => squad.riderIds), ...stats.keys()]);
  const raws = RIDERS.filter((rider) => listed.has(rider.id));

  const riders = z.array(leagueRiderSchema).parse(
    raws.map((raw) => {
      const code = raw.nation ?? "";
      const nation = nations.find((n) => n.code === code);
      return {
        ...mapRawRiderToLeagueRider(raw, stats.get(raw.id)),
        teamId: code,
        teamName: nation?.name ?? code,
        teamSubName: "",
        teamColor: nation?.color ?? "#64748b",
        teamIcon: code,
      };
    }),
  );
  return withSkills(riders, raws);
}

export async function getNationLeagueTeams(): Promise<LeagueTeam[]> {
  return nationTeams("nation-league");
}

export async function getNationJuniorTeams(): Promise<LeagueTeam[]> {
  return nationTeams("nation-junior");
}

const nationRefs = seasonMap<string, TeamRef>(() =>
  NATIONS.map((nation) => [
    nation.code,
    {
      id: nation.code,
      name: nation.name,
      subName: "",
      short: nation.code,
      color: nation.color,
      badgeIcon: nation.code,
    },
  ]),
);

/** One national match (League, Junior or Games) as the match page needs it. Null when it does not exist or a side is not a nation yet. */
export async function getNationFixture(id: string): Promise<FixtureWithTeams | null> {
  const fixture = [...SEASON_FIXTURES, ...NATION_GAMES_FIXTURES].find(
    (f) => f.id === id && f.competitionId.startsWith("nation-"),
  );
  if (!fixture) return null;

  const matches = await readSummaries();
  // Nation Games knockout: the nations come from the results.
  const nations =
    fixture.competitionId === "nation-games"
      ? resolveNationGames(matches).participants.get(id)
      : fixture;
  const home = nations && nationRefs.get(nations.homeId);
  const away = nations && nationRefs.get(nations.awayId);
  if (!home || !away) return null;

  const stored = matches[id];
  const score = stored && isFinished(stored) ? scoreOf(stored) : null;

  return fixtureWithTeamsSchema.parse({
    id: fixture.id,
    competitionId: fixture.competitionId,
    matchday: fixture.matchday,
    date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
    time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
    homeId: home.id,
    awayId: away.id,
    stadium: participantOf(fixture.competitionId, home.id)?.stadium.name ?? "",
    homeScore: score?.home ?? null,
    awayScore: score?.away ?? null,
    home,
    away,
  });
}

async function getNationFixtures(competitionId: NationTag): Promise<FixtureWithTeams[]> {
  const fixtures = SEASON_FIXTURES.filter((fixture) => fixture.competitionId === competitionId);
  const matches = await readSummaries();
  return z.array(fixtureWithTeamsSchema).parse(
    fixtures
      .map((fixture) => {
        const home = nationRefs.get(fixture.homeId);
        const away = nationRefs.get(fixture.awayId);
        if (!home || !away) return null;
        const stored = matches[fixture.id];
        const score = stored && isFinished(stored) ? scoreOf(stored) : null;
        return {
          id: fixture.id,
          competitionId: fixture.competitionId,
          matchday: fixture.matchday,
          date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
          time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
          homeId: fixture.homeId,
          awayId: fixture.awayId,
          stadium: "",
          homeScore: score?.home ?? null,
          awayScore: score?.away ?? null,
          home,
          away,
        };
      })
      .filter((fixture) => fixture !== null),
  );
}

export async function getNationLeagueFixtures(): Promise<FixtureWithTeams[]> {
  return getNationFixtures("nation-league");
}

export async function getNationJuniorFixtures(): Promise<FixtureWithTeams[]> {
  return getNationFixtures("nation-junior");
}

export type NationGroupTableRow = NationGroupRow & { name: string; color: string };

export type NationGamesView = {
  tables: Record<"A" | "B", NationGroupTableRow[]>;
  groups: Record<"A" | "B", FixtureWithTeams[]>;
  /** Semi-finals, third place match, final. A side not known yet has an empty id. */
  final: FixtureWithTeams[];
};

/** Placeholder names of the knockout sides, [home, away]. */
const KNOCKOUT_SIDES: Record<string, [string, string]> = {
  "nation-games-semi-1": ["1st Group A", "2nd Group B"],
  "nation-games-semi-2": ["1st Group B", "2nd Group A"],
  "nation-games-third": ["Loser SF 1", "Loser SF 2"],
  "nation-games-final": ["Winner SF 1", "Winner SF 2"],
};

const placeholderRef = (name: string): TeamRef => ({
  id: "",
  name,
  subName: "",
  short: "TBD",
  color: "#334155",
  badgeIcon: "?",
});

export async function getNationGames(): Promise<NationGamesView> {
  const matches = await readSummaries();
  const { participants, tables } = resolveNationGames(matches);
  const named = (rows: NationGroupRow[]): NationGroupTableRow[] =>
    rows.map((row) => {
      const nation = nationRefs.get(row.code)!;
      return { ...row, name: nation.name, color: nation.color };
    });

  const hydrated = NATION_GAMES_FIXTURES.map((fixture) => {
    const nations = participants.get(fixture.id);
    const names = KNOCKOUT_SIDES[fixture.id] ?? ["TBD", "TBD"];
    const home = (nations && nationRefs.get(nations.homeId)) ?? placeholderRef(names[0]);
    const away = (nations && nationRefs.get(nations.awayId)) ?? placeholderRef(names[1]);
    const stored = matches[fixture.id];
    const score = stored && isFinished(stored) ? scoreOf(stored) : null;

    return fixtureWithTeamsSchema.parse({
      id: fixture.id,
      competitionId: fixture.competitionId,
      matchday: fixture.matchday,
      date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
      time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
      homeId: home.id,
      awayId: away.id,
      stadium: "TBD",
      homeScore: score?.home ?? null,
      awayScore: score?.away ?? null,
      home,
      away,
    });
  });

  const groupOf = new Map(NATION_GAMES_FIXTURES.map((f) => [f.id, f.group]));
  return {
    tables: { A: named(tables.A), B: named(tables.B) },
    groups: {
      A: hydrated.filter((f) => groupOf.get(f.id) === "A"),
      B: hydrated.filter((f) => groupOf.get(f.id) === "B"),
    },
    final: hydrated.filter((f) => f.id in KNOCKOUT_SIDES),
  };
}

export async function getNationTeam(
  teamId: string,
  competition: "league" | "junior" | "games" = "league",
): Promise<LeagueTeam | null> {
  const teams =
    competition === "junior" ? await getNationJuniorTeams() : await getNationLeagueTeams();
  return teams.find((team) => team.id === teamId) ?? null;
}

export async function getNationTeamFixtures(
  teamId: string,
  competition: "league" | "junior" | "games",
): Promise<FixtureWithTeams[]> {
  if (competition === "games") {
    const games = await getNationGames();
    return [...games.groups.A, ...games.groups.B, ...games.final].filter(
      (fixture) => fixture.homeId === teamId || fixture.awayId === teamId,
    );
  }
  const fixtures = await (competition === "junior"
    ? getNationJuniorFixtures()
    : getNationLeagueFixtures());
  return fixtures.filter((fixture) => fixture.homeId === teamId || fixture.awayId === teamId);
}
