import { TableRow } from "@/components/table/table-row";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import {
  getCompetitionHistory,
  type CompetitionHistory,
  type HistoryCompetitionId,
  type HistoryTableRow,
} from "@/sports/speedway/api/competition-history";
import type { LeagueTeam } from "@/sports/speedway/types/league";
import type { LeagueParams } from "../league/search-params";
import { StandingsLegend } from "../league/tabs/table/standings-legend";
import { StandingsTable } from "../league/tabs/table/standings-table";
import { StandingsToolbar } from "../league/tabs/table/standings-toolbar";
import { HistoryRounds } from "../shared/history/history-rounds";
import { NationGroupTable } from "./nation-group-table";

/** Archive id of the selected Nation competition (4Teams and Pairs depend on Seniors / Juniors). */
function historyId(params: LeagueParams): HistoryCompetitionId {
  const junior = params.category === "junior";
  switch (params.competition) {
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

function LeagueTable({ history, params }: { history: CompetitionHistory; params: LeagueParams }) {
  const teams = history.table.flatMap((row) => toLeagueTeam(row) ?? []);
  return (
    <>
      <StandingsToolbar params={params} />
      <StandingsTable title={null} teams={teams} params={params} linkRows={false} />
      <StandingsLegend promotion={false} relegation />
    </>
  );
}

function GamesHistory({ history }: { history: CompetitionHistory }) {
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
      <SectionTitle>Knockout</SectionTitle>
      <HistoryRounds rounds={history.rounds} pairLabel={(id) => PAIR_LABELS[id]} />
    </>
  );
}

/** 4Teams and Pairs: only the final classification is kept (no heat-by-heat results of the events). */
function Classification({ history }: { history: CompetitionHistory }) {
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
    </>
  );
}

/**
 * History tab of the Nation page: the result of a finished season in the selected competition.
 * League and Junior look like the Table tab, Games shows the groups and the knockout, 4Teams and
 * Pairs the final classification. Rows and cards are not links: the nation aside shows the current season.
 */
export function NationHistoryTab({ params }: { params: LeagueParams }) {
  const history = getCompetitionHistory(params.season, historyId(params));
  if (!history) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        No data for this competition in this season
      </p>
    );
  }

  return (
    <div className="mt-1 min-w-0">
      {params.competition === "games" ? (
        <GamesHistory history={history} />
      ) : params.competition === "fours" || params.competition === "pairs" ? (
        <Classification history={history} />
      ) : (
        <LeagueTable history={history} params={params} />
      )}
    </div>
  );
}
