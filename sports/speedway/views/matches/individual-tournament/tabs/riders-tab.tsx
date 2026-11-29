import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { PositionBadge, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type {
  IndividualTournamentData,
  TournamentStandingView,
} from "@/sports/speedway/api/individual";
import { riderHref, type TournamentParams } from "../tournament-params";

const STAGE_WIDTH = "w-8 text-center sm:w-10";

const COLUMNS: Column<TournamentStandingView>[] = [
  { id: "regular", header: "Reg", title: "Regular round points", cell: (r) => r.regular, width: STAGE_WIDTH },
  { id: "final", header: "Fin", title: "Final points", cell: (r) => r.final, width: STAGE_WIDTH },
  {
    id: "total",
    header: "Pts",
    title: "Tournament points (regular round + final)",
    cell: (r) => r.total,
    width: POINTS_COLUMN_WIDTH,
    emphasis: true,
  },
];

/** Riders tab: the 16 riders by start number with their tournament points. */
export function RidersTab({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const ageOf = new Map(tournament.riders.map((rider) => [rider.id, rider.age]));
  const rows = [...tournament.standings].sort((a, b) => a.startNumber - b.startNumber);

  return (
    <div className="pt-3 pb-3">
      {tournament.started ? null : (
        <p className="mb-1 rounded-xl border border-line bg-control px-3 py-2 text-xs font-semibold text-fg-muted">
          Start numbers are drawn for this tournament and fixed once the first heat is ridden.
        </p>
      )}

      <div className="sticky top-0 z-10 bg-main">
        <TableHeader
          columns={COLUMNS}
          lead={
            <>
              <span className="w-6 text-center font-bold sm:w-7">No.</span>
              <span>Rider</span>
            </>
          }
        />
      </div>

      <ol className="px-1 pb-1">
        {rows.map((row) => (
          <TableRow
            key={row.riderId}
            item={row}
            columns={COLUMNS}
            href={riderHref(params, row.riderId)}
            selected={params.rider === row.riderId}
            density="detailed"
            lead={
              <>
                <PositionBadge value={row.startNumber} className="bg-chip text-chip-foreground font-bold" />
                <RowName
                  primary={`${row.firstName} ${row.lastName}`}
                  secondary={`${ageOf.get(row.riderId) ?? ""} y/o`}
                />
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}