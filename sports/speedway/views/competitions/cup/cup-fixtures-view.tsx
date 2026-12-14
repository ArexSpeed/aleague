import {
  FixtureCard,
  type FixtureCardData,
  type FixtureCardTeam,
} from "@/components/fixtures/fixture-card";
import { FixtureList, type FixtureGroupData } from "@/components/fixtures/fixture-list";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import type {
  CupFixturesView as CupFixturesData,
  CupLegView,
  CupPairView,
  CupRoundBlock,
  CupTeamView,
} from "@/sports/speedway/api/cup";
import type { CupPairState } from "@/sports/speedway/types/cup";
import { buildCupHref, type CupParams } from "./search-params";

const STATE_LABEL: Record<CupPairState, string> = {
  pending: "Pending",
  "leg1-played": "Leg 1 played",
  decided: "Decided",
  "needs-runoff": "Run-off needed",
};

const PENDING_TEAM: FixtureCardTeam = {
  name: "Draw pending",
  color: "#334155",
  icon: "?",
  href: null,
};

type TeamHref = (clubId: string) => string;

function toTeam(team: CupTeamView | null, teamHref: TeamHref): FixtureCardTeam {
  if (!team) return PENDING_TEAM;
  return {
    name: team.name,
    subName: team.subName,
    color: team.color,
    icon: team.icon,
    href: teamHref(team.clubId),
  };
}

function toCard(
  leg: CupLegView,
  teamHref: TeamHref,
  today: string,
  /** A pair of one match has no "Leg 1" caption. */
  showLeg: boolean,
): FixtureCardData {
  const played = leg.score !== null;
  const draw = leg.score !== null && leg.score.home === leg.score.away;
  return {
    id: leg.id,
    home: toTeam(leg.home, teamHref),
    away: toTeam(leg.away, teamHref),
    score: leg.score,
    status: getFixtureStatus({ date: null, time: null, played, draw }, today),
    matchHref: leg.href,
    ...(showLeg ? { label: `Leg ${leg.leg}` } : {}),
  };
}

function keepPair(pair: CupPairView, schedule: CupParams["schedule"]): boolean {
  if (schedule === "upcoming") return pair.legs.some((leg) => leg.score === null);
  if (schedule === "recent") return pair.legs.some((leg) => leg.score !== null);
  return true;
}

function Pair({ pair, teamHref, today }: { pair: CupPairView; teamHref: TeamHref; today: string }) {
  return (
    <li className="border-line bg-fg/5 space-y-1.5 rounded-2xl border p-1.5">
      <ul className="space-y-1.5">
        {pair.legs.map((leg) => (
          <FixtureCard key={leg.id} fixture={toCard(leg, teamHref, today, pair.legs.length > 1)} />
        ))}
      </ul>
      <div className="text-fg-faint flex items-center justify-between gap-2 px-2 pb-0.5 text-[11px] font-black tracking-wider uppercase">
        <span>
          Pair {pair.number} • {STATE_LABEL[pair.state]}
        </span>
        <span className="tabular-nums">{pair.aggregate ?? "– : –"}</span>
      </div>
    </li>
  );
}

function RoundContent({
  round,
  params,
  teamHref,
  today,
}: {
  round: CupRoundBlock;
  params: CupParams;
  teamHref: TeamHref;
  today: string;
}) {
  const compact = params.view === "compact";
  return (
    <div className="space-y-4">
      {round.blocked ? (
        <p className="border-line bg-control text-fg-muted rounded-xl border px-3 py-2 text-xs font-semibold">
          {round.blocked}
        </p>
      ) : null}
      {round.groups.map((group) => (
        <section key={group.id} className="space-y-2">
          {group.title ? (
            <header className="px-1">
              <h3 className="text-fg-muted text-xs font-black uppercase">{group.title}</h3>
              {compact ? null : (
                <p className="text-fg-faint text-[11px] font-semibold">{group.subtitle}</p>
              )}
            </header>
          ) : null}
          <ul className="space-y-2">
            {group.pairs.map((pair) => (
              <Pair key={pair.number} pair={pair} teamHref={teamHref} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Cup fixtures: rounds as FixtureList groups, place groups and pairs inside. */
export function CupFixturesView({
  view,
  params,
  today,
  teamHref = (team) => buildCupHref(params, { team }),
}: {
  view: CupFixturesData;
  params: CupParams;
  today: string;
  /** Where a click on a club goes; the Cup opens it in its aside. */
  teamHref?: TeamHref;
}) {
  const filtered = view.rounds
    .map((round): CupRoundBlock => ({
      ...round,
      groups: round.groups
        .map((group) => ({
          ...group,
          pairs: group.pairs.filter((pair) => keepPair(pair, params.schedule)),
        }))
        .filter((group) => group.pairs.length > 0),
    }))
    .filter((round) => round.groups.length > 0);

  // Newest round first for "Recent", like the league does with dates.
  const ordered = params.schedule === "recent" ? [...filtered].reverse() : filtered;

  const groups: FixtureGroupData[] = ordered.map((round) => ({
    id: round.id,
    title: round.label,
    content: <RoundContent round={round} params={params} teamHref={teamHref} today={today} />,
  }));

  return <FixtureList groups={groups} empty="No matches" />;
}
