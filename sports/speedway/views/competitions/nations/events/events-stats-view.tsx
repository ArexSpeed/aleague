import { getTeamEventStatsView, teamEventTag } from "@/sports/speedway/api/team-event";
import { buildLeagueHref, type LeagueParams } from "../../league/search-params";
import { RidersTable } from "../../shared/stats/riders-table";
import { StatsToolbar } from "../../shared/stats/stats-toolbar";

/** Nation 4Teams and Pairs Stats: riders of the chosen competition and category only (seniors and juniors apart). */
export async function EventsStatsView({
  params,
  competition,
}: {
  params: LeagueParams;
  competition: "fours" | "pairs";
}) {
  const riders = await getTeamEventStatsView(teamEventTag(competition, params.category));

  return (
    <div className="mt-1 flex min-h-0 min-w-0 flex-1 flex-col">
      <StatsToolbar
        query={params.stats}
        riders={riders}
        clubLabel="Nations"
        venue="all"
        showVenue={false}
        metrics={params.metrics}
        view={params.view}
        hrefFor={(patch) => buildLeagueHref(params, patch)}
      />
      {riders.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
          No rider stats yet
        </div>
      ) : (
        <RidersTable
          query={params.stats}
          sortHrefFor={(stats) => buildLeagueHref(params, { stats })}
          riders={riders}
          metrics={params.metrics}
          venue="all"
          view={params.view}
          // A click opens the nation of the rider in the aside, straight on the Riders tab.
          hrefFor={(rider) => buildLeagueHref(params, { team: rider.teamId, panel: "riders" })}
        />
      )}
    </div>
  );
}