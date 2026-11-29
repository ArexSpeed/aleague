import type { Column } from "@/components/table/columns";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import { ViewModeToggle } from "@/components/toggle/view-mode-toggle";
import type {
  TournamentsTableView as TableData,
  TournamentsTableViewRow as Row,
} from "@/sports/speedway/api/tournaments";
import { buildTournamentHref, type TournamentParams } from "./search-params";

const COLUMNS: Column<Row>[] = [
  { id: "stage", header: "Stage", title: "Round the club is in", cell: (r) => r.stage, width: "w-16 text-center sm:w-20" },
  { id: "games", header: "M", title: "Matches", cell: (r) => r.games },
  { id: "points", header: "Pts", title: "Heat points", cell: (r) => r.points, emphasis: true },
];

/** Settled places look like the league's badges; provisional ones are dimmed. */
function placeBadgeClass(row: Row): string {
  if (row.decided && row.place !== null) return podiumBadgeClass(row.place);
  return "bg-chip text-chip-foreground font-semibold opacity-50";
}

/** Pairs and Fours: the current order of all clubs of the tournament, like the cup table. */
export function TournamentsTableView({ view, params }: { view: TableData; params: TournamentParams }) {
  return (
    <div className="mt-1 min-w-0">
      <div className="flex shrink-0 items-center justify-end py-1.5">
        <ViewModeToggle value={params.view} hrefFor={(next) => buildTournamentHref(params, { view: next })} />
      </div>

      {view.blocked ? (
        <p className="mb-1 rounded-xl border border-line bg-control px-3 py-2 text-xs font-semibold text-fg-muted">
          {view.blocked}
        </p>
      ) : null}

      <div className="sticky top-0 z-10 bg-main">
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
        {view.rows.map((row) => (
          <TableRow
            key={row.clubId}
            item={row}
            columns={COLUMNS}
            href={buildTournamentHref(params, { team: row.clubId })}
            selected={params.team === row.clubId}
            density={params.view}
            lead={
              <>
                <PositionBadge value={row.place ?? "–"} className={placeBadgeClass(row)} />
                <ColorDot color={row.color} />
                <RowName primary={row.name.split(" ")[0] ?? row.name} secondary={row.subName} />
                {row.rangeLabel ? (
                  <span className="shrink-0 rounded-md bg-fg/5 px-1.5 py-0.5 text-[10px] font-bold text-fg-faint">
                    {row.rangeLabel}
                  </span>
                ) : null}
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}