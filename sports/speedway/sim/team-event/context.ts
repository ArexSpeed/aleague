import {
  NATION_EVENT_DEFINITIONS,
  NATION_EVENT_FIXTURES,
  NATIONS,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";
import type { TeamEventFixture } from "@/sports/speedway/types/team-event";
import { readSummaries } from "../results-store";
import { compareTable } from "../standings";
import { computeTeamStats, emptyTeamStats, isFinished } from "../stats";
import type { TeamEventTag } from "./ids";
import type { ResolveInput } from "./resolve";
import { getStoredTeamEvents } from "./store";

/** Loads what resolve.ts needs: the league table, the fixtures and the started matches of one competition. */

/** Nation League seeds the senior competitions, Nation Junior the junior ones. */
const leagueTagOf = (tag: TeamEventTag) =>
  tag.includes("-junior-") ? "nation-junior" : "nation-league";

/** Nation codes best first, or null while a match of the league has not been ridden. */
async function finalLeagueOrder(tag: TeamEventTag): Promise<string[] | null> {
  const league = leagueTagOf(tag);
  const matches = await readSummaries();
  const fixtures = SEASON_FIXTURES.filter((fixture) => fixture.competitionId === league);
  if (fixtures.length === 0) return null;
  if (fixtures.some((fixture) => !matches[fixture.id] || !isFinished(matches[fixture.id]!))) {
    return null;
  }

  const stats = computeTeamStats(matches, (fixture) => fixture.competitionId === league);
  const codes = new Set(NATION_EVENT_DEFINITIONS.find((def) => def.id === tag)?.seedOrder ?? []);
  return NATIONS.filter((nation) => codes.has(nation.code))
    .map((nation) => ({ code: nation.code, stats: stats.get(nation.code) ?? emptyTeamStats() }))
    .sort((a, b) => compareTable(a.stats, b.stats) || a.code.localeCompare(b.code))
    .map((row) => row.code);
}

export async function loadResolveInput(tag: TeamEventTag): Promise<ResolveInput> {
  const definition = NATION_EVENT_DEFINITIONS.find((def) => def.id === tag);
  if (!definition) throw new Error(`Unknown competition ${tag}`);
  const fixtures: TeamEventFixture[] = NATION_EVENT_FIXTURES.filter(
    (fixture) => fixture.competitionId === tag,
  );
  const [leagueOrder, stored] = await Promise.all([
    finalLeagueOrder(tag),
    getStoredTeamEvents(fixtures.map((fixture) => fixture.id)),
  ]);
  return { definition, fixtures, leagueOrder, stored };
}
