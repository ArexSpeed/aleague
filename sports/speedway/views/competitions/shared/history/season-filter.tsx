import { SegmentedControl } from "@/components/toggle/segmented-control";
import { getHistorySeasons } from "@/sports/speedway/api/history-store";
import { historySeasonLabel, type HistorySeasonId } from "@/sports/speedway/data/history/seasons";

/**
 * Season line of the History tab (finished seasons only). The same look as the Group line,
 * so every competition kind picks its season the same way.
 */
export async function SeasonFilter({
  active,
  hrefFor,
}: {
  active: HistorySeasonId;
  hrefFor: (season: HistorySeasonId) => string;
}) {
  const seasons = await getHistorySeasons();
  return (
    <div className="min-w-0 py-0.5">
      <SegmentedControl
        label="Season"
        variant="brand"
        options={seasons.map((season) => ({
          key: season,
          label: historySeasonLabel(season),
          active: active === season,
          href: hrefFor(season),
        }))}
      />
    </div>
  );
}
