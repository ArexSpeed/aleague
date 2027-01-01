import { TeamLogo } from "@/components/data/team-logo";
import type { Column } from "@/components/table/columns";
import { DataTable } from "@/components/table/data-table";
import { PositionBadge, RowName, podiumBadgeClass } from "@/components/table/row-lead";
import { getHistoryPlaces } from "@/sports/speedway/api/history/places";
import { buildMedalTable, type MedalRow } from "@/sports/speedway/sim/history/medals";
import { EmptyHistory } from "../../empty-history";
import type { HistoryParams } from "../../search-params";
import { archiveIds } from "../../selected-competition";

const COLUMNS: Column<MedalRow>[] = [
  { id: "gold", header: "🥇", title: "Gold", width: "w-7 text-center sm:w-9", cell: (r) => r.gold },
  {
    id: "silver",
    header: "🥈",
    title: "Silver",
    width: "w-7 text-center sm:w-9",
    cell: (r) => r.silver,
  },
  {
    id: "bronze",
    header: "🥉",
    title: "Bronze",
    width: "w-7 text-center sm:w-9",
    cell: (r) => r.bronze,
  },
  {
    id: "total",
    header: "ALL",
    title: "All medals",
    width: "w-9 text-center sm:w-11",
    emphasis: true,
    cell: (r) => r.total,
  },
];

/** Medals of one competition over all finished seasons. */
export async function MedalsTab({ params }: { params: HistoryParams }) {
  const { entries, holders } = await getHistoryPlaces(archiveIds(params));
  const rows = buildMedalTable(entries);
  const label =
    params.kind === "individual" ? "Rider" : params.kind === "nation" ? "Nation" : "Club";

  if (rows.length === 0) {
    return <EmptyHistory>No medals in this competition yet</EmptyHistory>;
  }

  return (
    <div className="flex min-w-0 flex-col">
      <DataTable
        items={rows}
        columns={COLUMNS}
        getKey={(row) => row.holderId}
        headerLead={
          <>
            <span className="w-6 text-center font-bold sm:w-7">#</span>
            <span>{label}</span>
          </>
        }
        renderLead={(row) => {
          const holder = holders.get(row.holderId)!;
          return (
            <>
              <PositionBadge value={row.pos} className={podiumBadgeClass(row.pos)} />
              <TeamLogo
                color={holder.color}
                icon={holder.icon}
                className="size-6 text-xs sm:size-7 sm:text-sm"
              />
              <RowName primary={holder.name} />
            </>
          );
        }}
      />
    </div>
  );
}
