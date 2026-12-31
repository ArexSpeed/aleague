import { MetricsToggle, type Metrics } from "@/components/toggle/metrics-toggle";
import { VenueToggle, type Venue } from "@/components/toggle/venue-toggle";
import { ViewModeToggle, type ViewMode } from "@/components/toggle/view-mode-toggle";
import type { LeagueRiderWithSkills } from "@/sports/speedway/types/league";
import { StatsFilterDialog } from "./stats-filter-dialog";
import { clubOptions, type StatsQuery } from "./stats-query";

export type StatsToolbarPatch = { venue?: Venue; metrics?: Metrics; view?: ViewMode };

type StatsToolbarProps = {
  venue: Venue;
  metrics: Metrics;
  view: ViewMode;
  /** Filters and sorting from the URL. */
  query: StatsQuery;
  /** Unfiltered list, the source of the club options. */
  riders: readonly LeagueRiderWithSkills[];
  clubLabel?: string;
  /** Page-specific URL builder (league, cup, tournaments): the current URL with `patch` applied. */
  hrefFor: (patch: StatsToolbarPatch) => string;
  /** Home / Away makes no sense in multi-club matches, Tournaments hide it. */
  showVenue?: boolean;
};

/** All / Home / Away + Stats / Skills on the left, filters and Detailed / Compact on the right. */
export function StatsToolbar({
  venue,
  metrics,
  view,
  query,
  riders,
  clubLabel = "Clubs",
  hrefFor,
  showVenue = true,
}: StatsToolbarProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 py-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {showVenue ? <VenueToggle value={venue} hrefFor={(next) => hrefFor({ venue: next })} /> : null}
        <MetricsToggle value={metrics} hrefFor={(next) => hrefFor({ metrics: next })} />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <StatsFilterDialog
          query={query}
          metrics={metrics}
          clubs={clubOptions(riders)}
          clubLabel={clubLabel}
        />
        <ViewModeToggle value={view} hrefFor={(next) => hrefFor({ view: next })} />
      </div>
    </div>
  );
}