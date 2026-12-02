import { z } from "zod";

import {
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";
import { matchScore } from "@/sports/speedway/engine/v1";
import { participantOf } from "@/sports/speedway/sim/participants";
import { readMatches } from "@/sports/speedway/sim/results-store";
import { emptyTeamStats, isFinished } from "@/sports/speedway/sim/stats";
import { leagueTeamSchema, type LeagueTeam } from "@/sports/speedway/types/league";
import {
  fixtureWithTeamsSchema,
  type FixtureWithTeams,
  type TeamRef,
} from "@/sports/speedway/types/fixtures";
import { NATION_JUNIOR_MAX_AGE } from "@/sports/speedway/sim/nation-panel";

const NATION_IDS = new Set(["ARK", "ARV", "CEL", "COS", "GOT", "MON", "RIV", "ROT"]);
const KICKOFF_TIMES = ["16:30", "17:00", "18:00", "19:30"];
const FIRST_WEEK = Date.UTC(2026, 10, 8);
export { NATION_JUNIOR_MAX_AGE };

function nationTeams(subName: string): LeagueTeam[] {
  const teams = NATIONS.filter((nation) => NATION_IDS.has(nation.code)).map((nation, index) =>
    leagueTeamSchema.parse({
      id: nation.code,
      name: nation.name,
      subName,
      short: nation.code,
      color: nation.color,
      colorGradient: "from-slate-500 to-slate-700",
      badgeIcon: nation.code,
      pos: index + 1,
      ...emptyTeamStats(),
      matches: [],
    }),
  );
  return z.array(leagueTeamSchema).parse(teams);
}

export async function getNationLeagueTeams(): Promise<LeagueTeam[]> {
  return nationTeams("");
}

export async function getNationJuniorTeams(): Promise<LeagueTeam[]> {
  return nationTeams("");
}

const nationRefs = new Map<string, TeamRef>(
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

  const home = nationRefs.get(fixture.homeId);
  const away = nationRefs.get(fixture.awayId);
  if (!home || !away) return null;

  const stored = (await readMatches())[id];
  const score = stored && isFinished(stored) ? matchScore(stored.heats) : null;

  return fixtureWithTeamsSchema.parse({
    id: fixture.id,
    competitionId: fixture.competitionId,
    matchday: fixture.matchday,
    date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
    time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
    homeId: fixture.homeId,
    awayId: fixture.awayId,
    stadium: participantOf(fixture.competitionId, fixture.homeId)?.stadium.name ?? "",
    homeScore: score?.home ?? null,
    awayScore: score?.away ?? null,
    home,
    away,
  });
}

async function getNationFixtures(
  competitionId: "nation-league" | "nation-junior",
): Promise<FixtureWithTeams[]> {
  const fixtures = SEASON_FIXTURES.filter((fixture) => fixture.competitionId === competitionId);
  return z.array(fixtureWithTeamsSchema).parse(
    fixtures
      .map((fixture) => {
        const home = nationRefs.get(fixture.homeId);
        const away = nationRefs.get(fixture.awayId);
        if (!home || !away) return null;
        return {
          id: fixture.id,
          competitionId: fixture.competitionId,
          matchday: fixture.matchday,
          date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
          time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
          homeId: fixture.homeId,
          awayId: fixture.awayId,
          stadium: "",
          homeScore: null,
          awayScore: null,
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

export type NationGamesView = {
  groups: Record<"A" | "B", FixtureWithTeams[]>;
  final: FixtureWithTeams[];
};

export async function getNationGames(): Promise<NationGamesView> {
  const hydrated = NATION_GAMES_FIXTURES.flatMap((fixture) => {
    const home = nationRefs.get(fixture.homeId);
    const away = nationRefs.get(fixture.awayId);
    if (!home || !away) return [];
    return [
      fixtureWithTeamsSchema.parse({
        id: fixture.id,
        competitionId: fixture.competitionId,
        matchday: fixture.matchday,
        date: new Date(FIRST_WEEK + (fixture.week - 1) * 7 * 86400000).toISOString().slice(0, 10),
        time: KICKOFF_TIMES[(fixture.matchday - 1) % KICKOFF_TIMES.length]!,
        homeId: fixture.homeId,
        awayId: fixture.awayId,
        stadium: "TBD",
        homeScore: null,
        awayScore: null,
        home,
        away,
      }),
    ];
  });

  return {
    groups: {
      A: hydrated.filter(
        (fixture) => NATION_GAMES_FIXTURES.find((item) => item.id === fixture.id)?.group === "A",
      ),
      B: hydrated.filter(
        (fixture) => NATION_GAMES_FIXTURES.find((item) => item.id === fixture.id)?.group === "B",
      ),
    },
    final: hydrated.filter(
      (fixture) =>
        NATION_GAMES_FIXTURES.find((item) => item.id === fixture.id)?.stage !== "regular",
    ),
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

export type NationRider = {
  id: string;
  name: string;
  age: number;
  role: string;
  strength: number;
  technique: number;
  fighting: number;
  reflex: number;
  condition: number;
  form: number;
  club: string;
};

export async function getNationRiders(
  teamId: string,
  competition: "league" | "junior" | "games",
): Promise<NationRider[]> {
  return RIDERS.filter((rider) => rider.nation === teamId)
    .filter((rider) => competition !== "junior" || rider.age <= NATION_JUNIOR_MAX_AGE)
    .sort((a, b) => b.strength - a.strength)
    .map((rider) => ({
      id: rider.id,
      name: `${rider.firstName} ${rider.lastName}`,
      age: rider.age,
      role: rider.age <= 19 ? "Junior U19" : rider.age <= 21 ? "Junior U21" : "Senior",
      strength: rider.strength,
      technique: rider.technique,
      fighting: rider.fighting,
      reflex: rider.reflex,
      condition: rider.condition,
      form: rider.form,
      club: rider.club,
    }));
}
