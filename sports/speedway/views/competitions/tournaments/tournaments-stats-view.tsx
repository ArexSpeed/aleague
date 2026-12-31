import { getRegioGroupOptions } from "@/sports/speedway/api/regio";
import { getTournamentsStatsView } from "@/sports/speedway/api/tournaments";
import { RidersTable } from "../shared/stats/riders-table";
import { StatsToolbar } from "../shared/stats/stats-toolbar";
import { RegioGroupFilter } from "./regio/regio-group-filter";
import { buildTournamentHref, type TournamentParams } from "./search-params";

/** Tournaments Stats: the cup's toolbar and riders table, fed with riders of the chosen tournament only. Regio adds the group filter. */
export async function TournamentsStatsView({ params }: { params: TournamentParams }) {
  const regio = params.competition === "regio";
  const [riders, groupOptions] = await Promise.all([
    getTournamentsStatsView(params.competition, params.group),
    regio ? getRegioGroupOptions() : Promise.resolve(null),
  ]);

  return (
    <div className="mt-1 flex min-h-0 min-w-0 flex-1 flex-col">
      {groupOptions ? <RegioGroupFilter params={params} options={groupOptions} /> : null}
      <StatsToolbar
        query={params.stats}
        riders={riders}
        venue="all"
        showVenue={false}
        metrics={params.metrics}
        view={params.view}
        hrefFor={(patch) => buildTournamentHref(params, patch)}
      />
      {riders.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
          No rider stats yet
        </div>
      ) : (
        <RidersTable
          query={params.stats}
          sortHrefFor={(stats) => buildTournamentHref(params, { stats })}
          riders={riders}
          metrics={params.metrics}
          venue="all"
          view={params.view}
          hrefFor={(rider) => buildTournamentHref(params, { team: rider.teamId, panel: "riders" })}
        />
      )}
    </div>
  );
}