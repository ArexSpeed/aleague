import Link from "next/link";
import type { ReactNode } from "react";

import { FixtureList } from "@/components/fixtures/fixture-list";
import { matchPath } from "@/lib/paths";
import { TableRow, type TableDensity } from "@/components/table/table-row";
import type { Venue } from "@/components/toggle/venue-toggle";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import {
  getCompetitionHistory,
  type CompetitionHistory,
  type HistoryClub,
  type HistoryCompetitionId,
  type HistoryNationFixture,
  type HistoryTableRow,
} from "@/sports/speedway/api/competition-history";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import type { TeamRef } from "@/sports/speedway/types/fixtures";
import { toHistoryGroups } from "./history-fixtures";
import type { LeagueTeam } from "@/sports/speedway/types/league";
import type { NationCompetition } from "@/sports/speedway/competitions-config";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { StandingsLegend } from "@/sports/speedway/views/competitions/league/tabs/table/standings-legend";
import { StandingsTable } from "@/sports/speedway/views/competitions/league/tabs/table/standings-table";
import { HistoryRounds } from "@/sports/speedway/views/competitions/shared/history/history-rounds";
import { NationGroupTable } from "@/sports/speedway/views/competitions/nations/nation-group-table";

type NationHistoryProps = {
  sport: string;
  season: HistorySeasonId;
  competition: NationCompetition;
  category: "senior" | "junior";
};

/** Archive id of the selected Nation competition (4Teams and Pairs depend on Seniors / Juniors). */
function historyId({ competition, category }: NationHistoryProps): HistoryCompetitionId {
  const junior = category === "junior";
  switch (competition) {
    case "junior":
      return "nation-junior";
    case "games":
      return "nation-games";
    case "fours":
      return junior ? "nation-junior-fours" : "nation-fours";
    case "pairs":
      return junior ? "nation-junior-pairs" : "nation-pairs";
    default:
      return "nation-league";
  }
}

const PAIR_LABELS: Record<string, string> = {
  "semi-1": "Semi-final",
  "semi-2": "Semi-final",
  third: "3rd place",
  final: "Final",
};

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="text-fg-muted px-2 pt-4 pb-1 text-[11px] font-black tracking-wider uppercase">
      {children}
    </h3>
  );
}

/** Nation League / Junior row -> the league table row (no zones: the last place is marked, like in Table). */
function toLeagueTeam(row: HistoryTableRow): LeagueTeam | null {
  if (!row.stats) return null;
  return {
    id: row.club.id,
    name: row.club.name,
    subName: "",
    short: row.club.short,
    color: row.club.color,
    colorGradient: "from-slate-500 to-slate-700",
    badgeIcon: row.club.icon,
    pos: row.pos,
    ...row.stats,
  };
}

const toRef = (club: HistoryClub): TeamRef => ({
  id: club.id,
  name: club.name,
  subName: club.subName,
  short: club.short,
  color: club.color,
  badgeIcon: club.icon,
});

/** Every match of the season, one group per round; a score opens that match of the season. */
function Fixtures({
  fixtures,
  sport,
  season,
  title,
}: {
  fixtures: HistoryNationFixture[];
  sport: string;
  season: HistorySeasonId;
  title: string;
}) {
  const groups = toHistoryGroups(
    fixtures.map((f) => ({ ...f, home: toRef(f.home), away: toRef(f.away) })),
    sport,
    season,
  );
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <FixtureList groups={groups} empty="No matches" />
    </>
  );
}

function LeagueTable({
  history,
  sport,
  season,
  venue,
  view,
  toolbar,
}: {
  history: CompetitionHistory;
  sport: string;
  season: HistorySeasonId;
  venue: Venue;
  view: TableDensity;
  toolbar: ReactNode;
}) {
  const teams = history.table.flatMap((row) => toLeagueTeam(row) ?? []);
  return (
    <>
      {toolbar}
      <StandingsTable title={null} teams={teams} venue={venue} view={view} />
      <StandingsLegend promotion={false} relegation />
      <Fixtures fixtures={history.fixtures} sport={sport} season={season} title="Fixtures" />
    </>
  );
}

function GamesHistory({
  history,
  sport,
  season,
}: {
  history: CompetitionHistory;
  sport: string;
  season: HistorySeasonId;
}) {
  return (
    <>
      <div className="grid gap-4 2xl:grid-cols-2">
        {(["A", "B"] as const).map((group) => {
          // The archive keeps one table; the places inside a group start from 1 again.
          const rows = history.table
            .filter((row) => row.group === group)
            .map((row, index) => ({
              code: row.club.id,
              name: row.club.name,
              color: row.club.color,
              pos: index + 1,
              games: row.games,
              won: row.won,
              draw: row.draw,
              lose: row.lost,
              bilans: row.bilans,
              points: row.stats?.points ?? 0,
            }));
          return (
            <section key={group} className="min-w-0">
              <h2 className="text-fg mb-2 text-sm font-black">Group {group}</h2>
              <NationGroupTable rows={rows} />
            </section>
          );
        })}
      </div>
      <Fixtures fixtures={history.fixtures} sport={sport} season={season} title="Group matches" />
      <SectionTitle>Knockout</SectionTitle>
      <HistoryRounds
        rounds={history.rounds}
        pairLabel={(id) => PAIR_LABELS[id]}
        matchHref={(id) => matchPath(sport, historyMatchId(season, id))}
      />
    </>
  );
}

const FOURS_STAGES = [
  { id: "semi-1", label: "Semifinal 1" },
  { id: "semi-2", label: "Semifinal 2" },
  { id: "final", label: "Final" },
];

/** 4Teams and Pairs: the final classification, and every match of the event (opens that match of the season). */
function Classification({
  history,
  ...props
}: { history: CompetitionHistory } & NationHistoryProps) {
  const { sport, season, competition } = props;
  const tag = historyId(props);
  const stages = competition === "fours" ? FOURS_STAGES : [{ id: "final", label: "Final" }];
  return (
    <>
      <SectionTitle>Final classification</SectionTitle>
      <ol className="px-1 pb-1">
        {history.places.map((entry) => (
          <TableRow
            key={entry.team.id}
            item={entry}
            columns={[]}
            lead={
              <>
                <PositionBadge value={entry.place} className={podiumBadgeClass(entry.place)} />
                <ColorDot color={entry.team.color} />
                <RowName primary={entry.team.name} />
              </>
            }
          />
        ))}
      </ol>
      <SectionTitle>Matches</SectionTitle>
      <ul className="space-y-1.5 px-1 pb-3">
        {stages.map((stage) => (
          <li key={stage.id}>
            <Link
              href={matchPath(sport, historyMatchId(season, `${tag}-${stage.id}`))}
              className="border-line bg-surface hover:bg-surface-hover text-fg block rounded-2xl border px-3 py-2 text-sm font-black transition-colors"
            >
              {stage.label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Result of a finished season in the selected Nation competition, used by the History tab of
 * Competitions and by the History page.
 * League and Junior look like the Table tab, Games shows the groups and the knockout, 4Teams and
 * Pairs the final classification and the matches of the event. Every match opens as it was ridden in the season
 * (read only); table rows are not links: the nation aside shows the current season.
 */
export async function NationHistoryTab({
  venue,
  view,
  toolbar,
  ...props
}: NationHistoryProps & { venue: Venue; view: TableDensity; toolbar: ReactNode }) {
  const { sport, season, competition } = props;
  const history = await getCompetitionHistory(season, historyId(props));
  if (!history) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        No data for this competition in this season
      </p>
    );
  }

  return (
    <div className="mt-1 min-w-0">
      {competition === "games" ? (
        <GamesHistory history={history} sport={sport} season={season} />
      ) : competition === "fours" || competition === "pairs" ? (
        <Classification history={history} {...props} />
      ) : (
        <LeagueTable
          history={history}
          sport={sport}
          season={season}
          venue={venue}
          view={view}
          toolbar={toolbar}
        />
      )}
    </div>
  );
}
