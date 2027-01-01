import { VenueToggle, type Venue } from "@/components/toggle/venue-toggle";
import { ViewModeToggle, type ViewMode } from "@/components/toggle/view-mode-toggle";

/** All / Home / Away on the left (only tables have it), Detailed / Compact on the right. */
export function StandingsToolbar({
  venue,
  view,
  venueHref,
  viewHref,
}: {
  venue?: Venue;
  view: ViewMode;
  venueHref?: (venue: Venue) => string;
  viewHref: (view: ViewMode) => string;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 py-1.5">
      {venue && venueHref ? <VenueToggle value={venue} hrefFor={venueHref} /> : <span />}
      <ViewModeToggle value={view} hrefFor={viewHref} />
    </div>
  );
}
