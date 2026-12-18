import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type {
  CompetitionHistory,
  HistoryIndividualRow,
} from "@/sports/speedway/api/competition-history";
import { IndividualToolbar } from "./individual-toolbar";
import type { IndividualParams } from "./search-params";

const POINTS_WIDTH = "w-7 text-center sm:w-9";

/** `prefix` is T for a national cycle (tournaments) and R for the Grand Prix (rounds). */
function columnsFor(rounds: number, prefix: "T" | "R"): Column<HistoryIndividualRow>[] {
  return [
    ...Array.from({ length: rounds }, (_, i): Column<HistoryIndividualRow> => ({
      id: `r${i + 1}`,
      header: `${prefix}${i + 1}`,
      title: `${prefix === "T" ? "Tournament" : "Round"} ${i + 1} points`,
      cell: (row) => row.perRound[i] ?? "–",
      width: POINTS_WIDTH,
    })),
    {
      id: "total",
      header: "Pts",
      title: "Points",
      cell: (row) => row.points,
      width: POINTS_COLUMN_WIDTH,
      emphasis: true,
    },
  ];
}

/**
 * History tab of Individual: the final table of a national cycle or of the Grand Prix of a finished
 * season. Riders are shown as they were at the end of that season. Rows are not links: the rider
 * panel shows the current season. The Grand Prix qualifier (GPE) is not in the archive.
 */
export function IndividualHistoryView({
  history,
  params,
  prefix,
}: {
  history: CompetitionHistory | null;
  params: IndividualParams;
  prefix: "T" | "R";
}) {
  if (!history || history.individual.length === 0) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        No data for this competition in this season
      </p>
    );
  }

  const columns = columnsFor(history.individual[0]?.perRound.length ?? 0, prefix);

  return (
    <div className="mt-1 min-w-0">
      <IndividualToolbar params={params} withSchedule={false} />

      <div className="bg-main sticky top-0 z-10">
        <TableHeader
          columns={columns}
          lead={
            <>
              <span className="w-6 text-center font-bold sm:w-7">#</span>
              <span>Rider</span>
            </>
          }
        />
      </div>

      <ol className="px-1 pb-1">
        {history.individual.map((row) => (
          <TableRow
            key={row.rider.id}
            item={row}
            columns={columns}
            density={params.view}
            detail={
              <>
                Places: {row.places.map((place) => place ?? "–").join(" · ")}
                {row.wins > 0 ? ` · ${row.wins} ${row.wins === 1 ? "win" : "wins"}` : ""}
              </>
            }
            lead={
              <>
                <PositionBadge value={row.pos} className={podiumBadgeClass(row.pos)} />
                <RowName
                  primary={row.rider.name}
                  secondary={`${row.rider.age} y/o · ${row.rider.club.short}`}
                />
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}
