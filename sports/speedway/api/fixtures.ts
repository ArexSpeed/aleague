import { z } from "zod";
import { cache } from "react";
import { connection } from "next/server";

import { CLUBS, LEAGUE_FINAL_FIXTURES, SEASON_FIXTURES } from "@/sports/speedway/data/season";
import { KICKOFF_TIMES } from "@/sports/speedway/sim/live/league-schedule";
import { readSchedule } from "@/sports/speedway/sim/live/store";
import { toGameTime } from "@/sports/speedway/sim/live/warsaw-time";
import { heatsPlayed, scoreOf, type MatchLike } from "@/sports/speedway/sim/match-summary";
import { resolveLeagueStages } from "@/sports/speedway/sim/league/resolve";
import { readSummaries } from "@/sports/speedway/sim/results-store";
import { isFinished } from "@/sports/speedway/sim/stats";
import {
  fixtureSchema,
  type Fixture,
  type FixtureWithTeams,
  type TeamRef,
} from "@/sports/speedway/types/fixtures";
import type { ScheduleEntry } from "@/sports/speedway/types/schedule";
import { resolveLeagueIds } from "./league";
import { getCupFixture } from "./cup";
import { getNationFixture } from "./nations";
import { getSuperCupFixture } from "./supercup";
import { seasonArray, seasonMap } from "@/sports/speedway/data/current-season";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Week 1 starts on Sunday 8 Nov 2026; one calendar week per week number. TODO: game clock. */
const FIRST_WEEK = Date.UTC(2026, 10, 8);

const CLUB_BY_ID = seasonMap(() => CLUBS.map((club) => [club.id, club]));
const TEAM_REFS = seasonMap<string, TeamRef>(() =>
  CLUBS.map((club) => [
    club.id,
    {
      id: club.id,
      name: club.name,
      subName: club.subName,
      short: club.short,
      color: club.color,
      badgeIcon: club.icon,
    },
  ]),
);

/**
 * Season fixtures -> what the UI needs. Date comes from the calendar week, the stadium from
 * the home club, and the kick-off time from the match's place inside its matchday
 * (stable, so a match has the same time in every filter). Scores are added per request.
 */
const FIXTURES: Fixture[] = seasonArray(() => {
  const slots = new Map<string, number>();
  return z.array(fixtureSchema).parse(
    [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES]
      .filter((f) => !f.competitionId.startsWith("regional-"))
      .map((f) => {
        const key = `${f.competitionId}:${f.matchday}`;
        const slot = slots.get(key) ?? 0;
        slots.set(key, slot + 1);
        return {
          id: f.id,
          competitionId: f.competitionId,
          matchday: f.matchday,
          date: new Date(FIRST_WEEK + (f.week - 1) * 7 * DAY_MS).toISOString().slice(0, 10),
          time: KICKOFF_TIMES[slot % KICKOFF_TIMES.length]!,
          homeId: f.homeId,
          awayId: f.awayId,
          stadium: CLUB_BY_ID.get(f.homeId)?.stadium.name ?? "",
          homeScore: null,
          awayScore: null,
        };
      }),
  );
});

/** `group` is the League sub-filter (all-league, gold-west, ...); unknown values mean all leagues. */
function inGroup(group?: string): Fixture[] {
  const leagueIds = resolveLeagueIds(group);
  return FIXTURES.filter((f) => leagueIds.includes(f.competitionId));
}

/**
 * Final stage fixtures get their clubs from the results. Those whose clubs are not known yet
 * are left out, so the lists never show empty cards.
 */
function withClubs(fixtures: Fixture[], matches: Record<string, MatchLike>): Fixture[] {
  const { participants } = resolveLeagueStages(matches);
  return fixtures.flatMap((fixture) => {
    if (fixture.homeId && fixture.awayId) return [fixture];
    const clubs = participants.get(fixture.id);
    if (!clubs) return [];
    const stadium = CLUB_BY_ID.get(clubs.homeId)?.stadium.name ?? "";
    return [{ ...fixture, ...clubs, stadium }];
  });
}

/** Saved kickoffs of the season, once per request. A page still works when they cannot be read. */
export const getSchedule = cache(async (): Promise<Map<string, ScheduleEntry>> => {
  await connection();
  try {
    return await readSchedule();
  } catch (error) {
    console.error("readSchedule failed", error);
    return new Map();
  }
});

/** Teams, the saved kickoff and, for finished matches, the final score. */
async function hydrate(
  fixtures: Fixture[],
  matches: Record<string, MatchLike>,
): Promise<FixtureWithTeams[]> {
  const schedule = await getSchedule();
  return fixtures.flatMap((fixture) => {
    const home = TEAM_REFS.get(fixture.homeId);
    const away = TEAM_REFS.get(fixture.awayId);
    if (!home || !away) return [];

    const stored = matches[fixture.id];
    const score = stored && isFinished(stored) ? scoreOf(stored) : null;
    const entry = schedule.get(fixture.id);
    const startsAt = entry?.startsAt;
    const live =
      !score && stored && entry?.mode === "auto" && heatsPlayed(stored) > 0
        ? scoreOf(stored)
        : undefined;
    return [
      {
        ...fixture,
        ...(startsAt ? toGameTime(startsAt) : {}),
        homeScore: score?.home ?? null,
        awayScore: score?.away ?? null,
        home,
        away,
        live,
      },
    ];
  });
}

/** `current` = the first matchday that still has a match to play; `total` = the longest league in the group. */
export async function getMatchdayInfo(group?: string): Promise<{ current: number; total: number }> {
  const matches = await readSummaries();
  const fixtures = withClubs(inGroup(group), matches);
  const total = Math.max(1, ...fixtures.map((f) => f.matchday));
  const open = fixtures.filter((f) => !(matches[f.id] && isFinished(matches[f.id]!)));
  return { current: Math.min(...open.map((f) => f.matchday), total), total };
}

export async function getMatchdayFixtures(
  matchday: number,
  group?: string,
): Promise<FixtureWithTeams[]> {
  const matches = await readSummaries();
  const fixtures = inGroup(group).filter((f) => f.matchday === matchday);
  return await hydrate(withClubs(fixtures, matches), matches);
}

/** All league fixtures of the group, with teams; the tab filters and groups them. */
export async function getFixtures(group?: string): Promise<FixtureWithTeams[]> {
  const matches = await readSummaries();
  return await hydrate(withClubs(inGroup(group), matches), matches);
}

/** Why the final stage of the selected league is not there yet; null when nothing is pending. */
export async function getFinalStageNotice(group?: string): Promise<string | null> {
  const [leagueId, ...others] = resolveLeagueIds(group);
  if (!leagueId || others.length > 0) return null;
  const state = resolveLeagueStages(await readSummaries()).finals.get(leagueId);
  if (state?.status !== "pending") return null;
  const unit = state.missing === 1 ? "match" : "matches";
  return `Final stage starts after round ${state.lastRound} (${state.missing} ${unit} left)`;
}

export async function getFixture(id: string): Promise<FixtureWithTeams | null> {
  if (id.startsWith("cup-supercup-")) return getSuperCupFixture(id);
  if (id.startsWith("cup-")) return getCupFixture(id);
  if (id.startsWith("nation-")) return getNationFixture(id);
  const matches = await readSummaries();
  const fixtures = FIXTURES.filter((f) => f.id === id);
  const [fixture] = await hydrate(withClubs(fixtures, matches), matches);
  return fixture ?? null;
}

/** Every league match of one club (home and away), by round. Regional matches join later. */
export async function getTeamFixtures(teamId: string): Promise<FixtureWithTeams[]> {
  const matches = await readSummaries();
  const own = withClubs(FIXTURES, matches)
    .filter((f) => f.homeId === teamId || f.awayId === teamId)
    .sort((a, b) => a.matchday - b.matchday);
  return await hydrate(own, matches);
}
