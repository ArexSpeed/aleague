import { TeamLogo } from "@/components/data/team-logo";
import type { Column } from "@/components/table/columns";
import { DataTable } from "@/components/table/data-table";
import { PersonName, PositionBadge, podiumBadgeClass } from "@/components/table/row-lead";
import { speedwayConfig } from "@/sports/speedway/config";
import type { RosterRider } from "@/sports/speedway/types/roster";
import {
  getRiderSkillsColumns,
  getSkillAverage,
} from "@/sports/speedway/views/competitions/shared/stats/riders-columns";

const AGE_COLUMN: Column<RosterRider> = {
  id: "age",
  header: "Age",
  title: "Age",
  width: "w-8 text-center sm:w-10",
  className: "font-semibold text-fg-muted",
  cell: (rider) => rider.age,
};

/** Age, then the same S T F R C AVG columns as League > Stats > Skills. Best rider first. */
export function RosterTable({ riders }: { riders: RosterRider[] }) {
  const sorted = [...riders].sort(
    (a, b) =>
      getSkillAverage(b.skills) - getSkillAverage(a.skills) || a.lastName.localeCompare(b.lastName),
  );

  return (
    <DataTable
      items={sorted}
      columns={[AGE_COLUMN, ...getRiderSkillsColumns<RosterRider>()]}
      getKey={(rider) => rider.id}
      headerLead={
        <>
          <span className="w-6 text-center font-bold sm:w-7">#</span>
          <span>{speedwayConfig.labels.participant}</span>
        </>
      }
      renderLead={(rider, index) => (
        <>
          <PositionBadge value={index + 1} className={podiumBadgeClass(index + 1)} />
          <TeamLogo
            color={rider.teamColor}
            icon={rider.teamIcon}
            className="size-6 text-xs sm:size-7 sm:text-sm"
          />
          <PersonName first={rider.firstName} last={rider.lastName} />
        </>
      )}
    />
  );
}
