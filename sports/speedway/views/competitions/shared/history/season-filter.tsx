import { SegmentedControl } from "@/components/toggle/segmented-control";
import {
  HISTORY_SEASON_IDS,
  historySeasonLabel,
  type HistorySeasonId,
} from "@/sports/speedway/data/history/seasons";

/**
 * Season line of the History tab (finished seasons only). The same look as the Group line,
 * so every competition kind picks its season the same way.
 */
export function SeasonFilter({
  active,
  hrefFor,
}: {
  active: HistorySeasonId;
  hrefFor: (season: HistorySeasonId) => string;
}) {
  return (
    <div className="min-w-0 py-0.5">
      <SegmentedControl
        label="Season"
        variant="brand"
        options={HISTORY_SEASON_IDS.map((season) => ({
          key: season,
          label: historySeasonLabel(season),
          active: active === season,
          href: hrefFor(season),
        }))}
      />
    </div>
  );
}
