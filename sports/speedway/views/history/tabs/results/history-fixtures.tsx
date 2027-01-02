import type { FixtureCardData, FixtureCardTeam } from "@/components/fixtures/fixture-card";
import type { FixtureGroupData } from "@/components/fixtures/fixture-list";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import { matchPath } from "@/lib/paths";
import type { HistoryFixture } from "@/sports/speedway/api/league-history";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import type { TeamRef } from "@/sports/speedway/types/fixtures";

/**
 * Finished-season matches -> card data. The score opens the match of that season (id with the season
 * number, see sim/history-match-id.ts). No team links (the team page shows the current season) and
 * no date: the history file does not keep one.
 */

const toTeam = (team: TeamRef): FixtureCardTeam => ({
  name: team.name,
  subName: team.subName,
  color: team.color,
  icon: team.badgeIcon,
  href: null,
});

function toCard(f: HistoryFixture, sport: string, season: HistorySeasonId): FixtureCardData {
  return {
    id: f.id,
    home: toTeam(f.home),
    away: toTeam(f.away),
    score: { home: f.homeScore, away: f.awayScore },
    status: getFixtureStatus(
      { date: null, time: null, played: true, draw: f.homeScore === f.awayScore },
      "",
    ),
    matchHref: matchPath(sport, historyMatchId(season, f.id)),
  };
}

/** One group per round, in the order of the given fixtures. */
export function toHistoryGroups(
  fixtures: HistoryFixture[],
  sport: string,
  season: HistorySeasonId,
): FixtureGroupData[] {
  const byRound = new Map<number, HistoryFixture[]>();
  for (const f of fixtures) byRound.set(f.matchday, [...(byRound.get(f.matchday) ?? []), f]);

  return [...byRound.entries()].map(([round, items]) => ({
    id: String(round),
    title: `Round ${round}`,
    fixtures: items.map((f) => toCard(f, sport, season)),
  }));
}
