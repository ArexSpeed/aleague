import { TeamLogo } from "@/components/data/team-logo";
import type { Column } from "@/components/table/columns";
import { DataTable } from "@/components/table/data-table";
import { PersonName, PositionBadge, podiumBadgeClass } from "@/components/table/row-lead";
import { speedwayConfig } from "@/sports/speedway/config";
import type { RosterRider, RosterRiderWithStats } from "@/sports/speedway/types/roster";
import { RiderMoreMenu } from "../rider-actions";
import {
  getRiderStatsColumns,
  getRiderSkillsColumns,
} from "@/sports/speedway/views/competitions/shared/stats/riders-columns";
import { sortByPoints, sortBySkills } from "./sort";

const AGE_COLUMN: Column<RosterRider> = {
  id: "age",
  header: "Age",
  title: "Age",
  width: "w-8 text-center sm:w-10",
  className: "font-semibold text-fg-muted",
  cell: (rider) => rider.age,
};

/** Empty place for the "more" menu, only where riders can be edited (current season). */
const MORE_COLUMN: Column<RosterRider> = {
  id: "more",
  header: "",
  width: "w-6 sm:w-7",
  cell: () => null,
};

type RowProps = {
  editable: boolean;
  /** Rider opened in the aside. */
  selectedId: string | undefined;
  hrefFor: (riderId: string) => string;
};

/** Shared by both tables: position, club badge and name. Riders arrive already sorted. */
function RosterRows<T extends RosterRider>({
  riders,
  columns,
  editable,
  selectedId,
  hrefFor,
}: RowProps & { riders: T[]; columns: Column<T>[] }) {
  return (
    <DataTable
      items={riders}
      columns={[...columns, ...(editable ? [MORE_COLUMN] : [])]}
      getKey={(rider) => rider.id}
      getHref={(rider) => hrefFor(rider.id)}
      isSelected={(rider) => rider.id === selectedId}
      renderAction={editable ? (rider) => <RiderMoreMenu rider={rider} /> : undefined}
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

/** Skills: age, then the same S T F R C AVG columns as League > Stats > Skills. Best rider first. */
export function RosterTable({ riders, ...rowProps }: RowProps & { riders: RosterRider[] }) {
  return (
    <RosterRows
      riders={sortBySkills(riders)}
      columns={[AGE_COLUMN, ...getRiderSkillsColumns<RosterRider>()]}
      {...rowProps}
    />
  );
}

/** Stats: age, then the same M H AM AH B PTS columns as League > Stats > Stats. Most points first. */
export function RosterStatsTable({
  riders,
  ...rowProps
}: RowProps & { riders: RosterRiderWithStats[] }) {
  return (
    <RosterRows
      riders={sortByPoints(riders)}
      columns={[AGE_COLUMN, ...getRiderStatsColumns<RosterRiderWithStats>("all")]}
      {...rowProps}
    />
  );
}
