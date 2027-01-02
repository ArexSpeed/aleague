import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import { matchPath } from "@/lib/paths";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import type {
  CompetitionHistory,
  HistoryTableRow,
} from "@/sports/speedway/api/competition-history";
import { formatBilans } from "@/sports/speedway/views/competitions/shared/stats/format";
import { HistoryRounds } from "@/sports/speedway/views/competitions/shared/history/history-rounds";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";

/** Three-digit point sums fit here; the league's default width is for two digits. */
const POINTS_WIDTH = "w-7 text-center sm:w-9";

const COLUMNS: Column<HistoryTableRow>[] = [
  { id: "games", header: "M", title: "Matches", cell: (r) => r.games },
  { id: "won", header: "W", title: "Wins", cell: (r) => r.won, className: "font-bold text-win" },
  { id: "draw", header: "D", title: "Draws", cell: (r) => r.draw },
  {
    id: "lost",
    header: "L",
    title: "Losses",
    cell: (r) => r.lost,
    className: "font-bold text-loss",
  },
  {
    id: "plus",
    header: "Pts+",
    title: "Points scored",
    cell: (r) => r.pointsPlus,
    width: POINTS_WIDTH,
  },
  {
    id: "minus",
    header: "Pts-",
    title: "Points conceded",
    cell: (r) => r.pointsMinus,
    width: POINTS_WIDTH,
  },
  {
    id: "bilans",
    header: "+/-",
    title: "Small points balance",
    cell: (r) => formatBilans(r.bilans),
    width: POINTS_COLUMN_WIDTH,
    emphasis: true,
  },
];

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="text-fg-muted px-2 pt-4 pb-1 text-[11px] font-black tracking-wider uppercase">
      {children}
    </h3>
  );
}

/**
 * History of the Cup and the SuperCup: the final places and the rounds of a finished season.
 * The SuperCup has no table, only the bracket. A leg opens its match of that season (read only);
 * table rows are not links: the team page shows the current season.
 */
export function CupHistoryView({
  history,
  competition,
  season,
  sport,
}: {
  history: CompetitionHistory | null;
  competition: "cup" | "supercup";
  season: HistorySeasonId;
  sport: string;
}) {
  if (!history) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        No {competition === "supercup" ? "SuperCup" : "Cup"} in this season
      </p>
    );
  }

  return (
    <div className="mt-1 min-w-0">
      {history.table.length > 0 ? (
        <>
          <SectionTitle>Final table</SectionTitle>
          <div className="bg-main sticky top-0 z-10">
            <TableHeader
              columns={COLUMNS}
              lead={
                <>
                  <span className="w-6 text-center font-bold sm:w-7">#</span>
                  <span>Team</span>
                </>
              }
            />
          </div>
          <ol className="px-1 pb-1">
            {history.table.map((row) => (
              <TableRow
                key={row.club.id}
                item={row}
                columns={COLUMNS}
                lead={
                  <>
                    <PositionBadge value={row.pos} className={podiumBadgeClass(row.pos)} />
                    <ColorDot color={row.club.color} />
                    <RowName
                      primary={row.club.name.split(" ")[0] ?? row.club.name}
                      secondary={row.club.subName}
                    />
                  </>
                }
              />
            ))}
          </ol>
        </>
      ) : null}

      <SectionTitle>Rounds</SectionTitle>
      <HistoryRounds
        rounds={history.rounds}
        matchHref={(fixtureId) => matchPath(sport, historyMatchId(season, fixtureId))}
      />
    </div>
  );
}
