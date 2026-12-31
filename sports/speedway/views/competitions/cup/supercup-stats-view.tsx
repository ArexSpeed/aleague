import { teamPath } from "@/lib/paths";
import { getSuperCupStatsView } from "@/sports/speedway/api/supercup";
import { RidersTable } from "../shared/stats/riders-table";
import { StatsToolbar } from "../shared/stats/stats-toolbar";
import { buildCupHref, type CupParams } from "./search-params";

/** SuperCup > Stats: riders of the clubs in the field, SuperCup matches only. */
export async function SuperCupStatsView({ params }: { params: CupParams }) {
  const riders = await getSuperCupStatsView();

  return (
    <div className="mt-1 flex min-h-0 min-w-0 flex-1 flex-col">
      <StatsToolbar
        query={params.stats}
        riders={riders}
        venue={params.venue}
        metrics={params.metrics}
        view={params.view}
        hrefFor={(patch) => buildCupHref(params, patch)}
      />
      <RidersTable
        query={params.stats}
        sortHrefFor={(stats) => buildCupHref(params, { stats })}
        riders={riders}
        metrics={params.metrics}
        venue={params.venue}
        view={params.view}
        hrefFor={(rider) => teamPath("speedway", rider.teamId)}
      />
    </div>
  );
}
