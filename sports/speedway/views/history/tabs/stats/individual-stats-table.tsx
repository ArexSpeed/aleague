import { TeamLogo } from "@/components/data/team-logo";
import type { Column } from "@/components/table/columns";
import { DataTable } from "@/components/table/data-table";
import { PersonName, PositionBadge, podiumBadgeClass } from "@/components/table/row-lead";
import type { HistoryIndividualStats } from "@/sports/speedway/api/history/stats";

const COLUMNS: Column<HistoryIndividualStats>[] = [
  { id: "tournaments", header: "T", title: "Tournaments", cell: (r) => r.line.tournaments },
  { id: "wins", header: "W", title: "Wins", cell: (r) => r.line.wins },
  {
    id: "podiums",
    header: "POD",
    title: "Podiums",
    width: "w-8 text-center sm:w-10",
    cell: (r) => r.line.podiums,
  },
  {
    id: "points",
    header: "PTS",
    title: "Points",
    width: "w-9 text-center sm:w-11",
    emphasis: true,
    cell: (r) => r.line.points,
  },
];

/** Classification of an individual competition of a finished season. */
export function IndividualStatsTable({
  rows,
  hrefFor,
}: {
  rows: HistoryIndividualStats[];
  hrefFor: (row: HistoryIndividualStats) => string;
}) {
  return (
    <DataTable
      items={rows}
      columns={COLUMNS}
      getKey={(row) => row.id}
      getHref={hrefFor}
      headerLead={
        <>
          <span className="w-6 text-center font-bold sm:w-7">#</span>
          <span>Rider</span>
        </>
      }
      renderLead={(row) => (
        <>
          <PositionBadge value={row.line.place} className={podiumBadgeClass(row.line.place)} />
          <TeamLogo
            color={row.teamColor}
            icon={row.teamIcon}
            className="size-6 text-xs sm:size-7 sm:text-sm"
          />
          <PersonName first={row.firstName} last={row.lastName} />
        </>
      )}
    />
  );
}
