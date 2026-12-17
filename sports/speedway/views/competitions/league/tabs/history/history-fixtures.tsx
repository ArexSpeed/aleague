import type { FixtureCardData, FixtureCardTeam } from "@/components/fixtures/fixture-card";
import type { FixtureGroupData } from "@/components/fixtures/fixture-list";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import type { HistoryFixture } from "@/sports/speedway/api/league-history";
import type { TeamRef } from "@/sports/speedway/types/fixtures";

/**
 * Finished-season matches -> card data. No team or match links: those pages show the current season,
 * and no date: the history file does not keep one.
 */

const toTeam = (team: TeamRef): FixtureCardTeam => ({
  name: team.name,
  subName: team.subName,
  color: team.color,
  icon: team.badgeIcon,
  href: null,
});

function toCard(f: HistoryFixture): FixtureCardData {
  return {
    id: f.id,
    home: toTeam(f.home),
    away: toTeam(f.away),
    score: { home: f.homeScore, away: f.awayScore },
    status: getFixtureStatus(
      { date: null, time: null, played: true, draw: f.homeScore === f.awayScore },
      "",
    ),
    matchHref: null,
  };
}

/** One group per round, in the order of the given fixtures. */
export function toHistoryGroups(fixtures: HistoryFixture[]): FixtureGroupData[] {
  const byRound = new Map<number, HistoryFixture[]>();
  for (const f of fixtures) byRound.set(f.matchday, [...(byRound.get(f.matchday) ?? []), f]);

  return [...byRound.entries()].map(([round, items]) => ({
    id: String(round),
    title: `Round ${round}`,
    fixtures: items.map(toCard),
  }));
}