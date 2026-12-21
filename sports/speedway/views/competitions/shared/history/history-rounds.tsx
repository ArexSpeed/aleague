import {
  FixtureCard,
  type FixtureCardData,
  type FixtureCardTeam,
} from "@/components/fixtures/fixture-card";
import { FixtureList, type FixtureGroupData } from "@/components/fixtures/fixture-list";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import type {
  HistoryClub,
  HistoryPair,
  HistoryRound,
} from "@/sports/speedway/api/competition-history";

/**
 * Rounds of a finished knockout (Cup, SuperCup, ...) as cards: the score is the sum of heat points
 * over the legs. With `matchHref` a pair that has saved matches shows one card per leg and each
 * score opens that match of the season (Cup, SuperCup). Without it the pair is one card, no links:
 * team pages show the current season.
 */

const toTeam = (club: HistoryClub): FixtureCardTeam => ({
  name: club.name.split(" ")[0] ?? club.name,
  subName: club.subName,
  color: club.color,
  icon: club.icon,
  href: null,
});

const statusOf = (score: { home: number; away: number } | null) =>
  getFixtureStatus(
    {
      date: null,
      time: null,
      played: score !== null,
      draw: score !== null && score.home === score.away,
    },
    "",
  );

function pairCard(pair: HistoryPair, label: string | undefined): FixtureCardData {
  const score = pair.score ? { home: pair.score.first, away: pair.score.second } : null;
  return {
    id: pair.id,
    home: toTeam(pair.first),
    away: toTeam(pair.second),
    score,
    status: statusOf(score),
    matchHref: null,
    label,
  };
}

function legCard(
  leg: HistoryPair["legs"][number],
  number: number,
  showLeg: boolean,
  matchHref: (fixtureId: string) => string,
): FixtureCardData {
  const score = { home: leg.homeScore, away: leg.awayScore };
  return {
    id: leg.id,
    home: toTeam(leg.home),
    away: toTeam(leg.away),
    score,
    status: statusOf(score),
    matchHref: matchHref(leg.id),
    ...(showLeg ? { label: `Leg ${number}` } : {}),
  };
}

/** A pair with saved matches: its legs, and the result over all of them under them. */
function PairWithLegs({
  pair,
  caption,
  matchHref,
}: {
  pair: HistoryPair;
  caption: string | undefined;
  matchHref: (fixtureId: string) => string;
}) {
  const showLeg = pair.legs.length > 1;
  return (
    <li className="border-line bg-fg/5 space-y-1.5 rounded-2xl border p-1.5">
      <ul className="space-y-1.5">
        {pair.legs.map((leg, index) => (
          <FixtureCard key={leg.id} fixture={legCard(leg, index + 1, showLeg, matchHref)} />
        ))}
      </ul>
      {showLeg || caption ? (
        <div className="text-fg-faint flex items-center justify-between gap-2 px-2 pb-0.5 text-[11px] font-black tracking-wider uppercase">
          <span>{caption ?? ""}</span>
          {showLeg && pair.score ? (
            <span className="tabular-nums">
              {pair.first.short} {pair.score.first} : {pair.score.second} {pair.second.short}
            </span>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function toGroups(
  rounds: HistoryRound[],
  pairLabel: ((pairId: string) => string | undefined) | undefined,
  matchHref: ((fixtureId: string) => string) | undefined,
): FixtureGroupData[] {
  return rounds.map((round) => {
    if (!matchHref) {
      return {
        id: round.id,
        title: round.label,
        fixtures: round.pairs.map((pair) => pairCard(pair, pairLabel?.(pair.id))),
      };
    }
    return {
      id: round.id,
      title: round.label,
      content: (
        <ul className="space-y-2">
          {round.pairs.map((pair) =>
            pair.legs.length > 0 ? (
              <PairWithLegs
                key={pair.id}
                pair={pair}
                caption={pairLabel?.(pair.id)}
                matchHref={matchHref}
              />
            ) : (
              <FixtureCard key={pair.id} fixture={pairCard(pair, pairLabel?.(pair.id))} />
            ),
          )}
        </ul>
      ),
    };
  });
}

export function HistoryRounds({
  rounds,
  pairLabel,
  matchHref,
}: {
  rounds: HistoryRound[];
  /** Small caption under the score of a pair (e.g. "Final"). */
  pairLabel?: (pairId: string) => string | undefined;
  /** Link of a leg's match page. Without it the pairs are plain cards. */
  matchHref?: (fixtureId: string) => string;
}) {
  return <FixtureList groups={toGroups(rounds, pairLabel, matchHref)} empty="No matches" />;
}
