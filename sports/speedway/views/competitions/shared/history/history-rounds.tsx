import type { FixtureCardData, FixtureCardTeam } from "@/components/fixtures/fixture-card";
import { FixtureList, type FixtureGroupData } from "@/components/fixtures/fixture-list";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import type { HistoryClub, HistoryRound } from "@/sports/speedway/api/competition-history";

/**
 * Rounds of a finished knockout (Cup, SuperCup, ...) as cards: the score is the sum of heat points
 * over the legs. No links: team and match pages show the current season.
 */

const toTeam = (club: HistoryClub): FixtureCardTeam => ({
  name: club.name.split(" ")[0] ?? club.name,
  subName: club.subName,
  color: club.color,
  icon: club.icon,
  href: null,
});

function toGroups(
  rounds: HistoryRound[],
  pairLabel?: (pairId: string) => string | undefined,
): FixtureGroupData[] {
  return rounds.map((round) => ({
    id: round.id,
    title: round.label,
    fixtures: round.pairs.map((pair): FixtureCardData => ({
      id: pair.id,
      home: toTeam(pair.first),
      away: toTeam(pair.second),
      score: pair.score ? { home: pair.score.first, away: pair.score.second } : null,
      status: getFixtureStatus(
        {
          date: null,
          time: null,
          played: pair.score !== null,
          draw: pair.score !== null && pair.score.first === pair.score.second,
        },
        "",
      ),
      matchHref: null,
      label: pairLabel?.(pair.id),
    })),
  }));
}

export function HistoryRounds({
  rounds,
  pairLabel,
}: {
  rounds: HistoryRound[];
  /** Small caption under the score of a pair (e.g. "Final"). */
  pairLabel?: (pairId: string) => string | undefined;
}) {
  return <FixtureList groups={toGroups(rounds, pairLabel)} empty="No matches" />;
}
