import { TeamLogo } from "@/components/data/team-logo";
import { DataTable } from "@/components/table/data-table";
import { PersonName, PositionBadge, RowName, podiumBadgeClass } from "@/components/table/row-lead";
import type { Metrics } from "@/components/toggle/metrics-toggle";
import type { Venue } from "@/components/toggle/venue-toggle";
import type { ViewMode } from "@/components/toggle/view-mode-toggle";
import { speedwayConfig } from "@/sports/speedway/config";
import type { LeagueRiderWithSkills } from "@/sports/speedway/types/league";
import { RiderDetail } from "./rider-detail";
import {
  getRiderDetailedColumns,
  getRiderSkillsColumns,
  getRiderStatsColumns,
  RIDER_AGE_COLUMN,
} from "./riders-columns";
import { filterRiders, resolveSort, sortRiders, type StatsQuery } from "./stats-query";

type RidersTableProps = {
  riders: LeagueRiderWithSkills[];
  metrics: Metrics;
  venue: Venue;
  view: ViewMode;
  /** Filters and sorting from the URL. */
  query: StatsQuery;
  /** Page-specific URL builder, used by the sortable headers. */
  sortHrefFor: (query: StatsQuery) => string;
  /** Where a click on a row goes (league: the rider's team in the aside). */
  hrefFor: (rider: LeagueRiderWithSkills) => string;
  /** History does not save tapes, exclusions and falls: the detailed rows leave them out. */
  showFaults?: boolean;
};

/**
 * Riders filtered and sorted by the URL state; default order is AVH (Stats) or average skill (Skills).
 * Compact = one line with sortable columns. Detailed (Stats only for now) = AVH on the first line,
 * tiles below. Skills has no detailed view yet and stays compact.
 */
export function RidersTable({
  riders,
  metrics,
  venue,
  view,
  query,
  sortHrefFor,
  hrefFor,
  showFaults = true,
}: RidersTableProps) {
  const skills = metrics === "skills";
  const detailed = !skills && view === "detailed";

  const filtered = filterRiders(riders, query, venue);
  const sorted = sortRiders(filtered, query, metrics, venue);
  const { sort, dir } = resolveSort(query, metrics);

  const base = skills
    ? getRiderSkillsColumns()
    : detailed
      ? getRiderDetailedColumns(venue)
      : getRiderStatsColumns(venue);

  // A click sorts descending, a second click on the same column turns the order around.
  const columns = detailed
    ? base
    : [RIDER_AGE_COLUMN, ...base].map((column) => {
        const active = column.id === sort;
        return {
          ...column,
          sorted: active ? dir : undefined,
          sortHref: sortHrefFor({
            ...query,
            sort: column.id,
            dir: active && dir === "desc" ? "asc" : undefined,
          }),
        };
      });

  return (
    <>
      {filtered.length < riders.length ? (
        <p className="text-fg-muted shrink-0 px-2.5 py-1 text-xs font-semibold">
          {filtered.length} / {riders.length} riders
        </p>
      ) : null}
      {riders.length > 0 && filtered.length === 0 ? (
        <div className="text-fg-faint flex flex-1 items-center justify-center py-12 text-sm font-semibold">
          No riders match filters
        </div>
      ) : (
        <DataTable
          items={sorted}
          columns={columns}
          getKey={(rider) => rider.id}
          density={detailed ? "detailed" : "compact"}
          showHeader={!detailed}
          getHref={hrefFor}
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
              {detailed ? (
                <RowName
                  primary={`${rider.firstName} ${rider.lastName}`}
                  secondary={rider.teamName}
                />
              ) : (
                <PersonName first={rider.firstName} last={rider.lastName} />
              )}
            </>
          )}
          renderDetail={
            detailed
              ? (rider) => <RiderDetail rider={rider} venue={venue} showFaults={showFaults} />
              : undefined
          }
        />
      )}
    </>
  );
}
