import { sportPath } from "@/lib/paths";
import { getHistoryStats } from "@/sports/speedway/api/history/stats";
import { seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { RidersTable } from "@/sports/speedway/views/competitions/shared/stats/riders-table";
import { StatsToolbar } from "@/sports/speedway/views/competitions/shared/stats/stats-toolbar";
import { EmptyHistory } from "../../empty-history";
import { historyHref, type HistoryParams } from "../../search-params";
import { riderCompetition } from "../../selected-competition";
import { IndividualStatsTable } from "./individual-stats-table";

/** Riders' statistics of one competition in one finished season. */
export async function StatsTab({ params }: { params: HistoryParams }) {
  const { sport, season } = params;
  const { id, nation } = riderCompetition(params);
  const { riders, individual } = await getHistoryStats(season, id, nation);
  const href = (patch: Partial<HistoryParams>) => historyHref(sport, { ...params, ...patch });

  // A row opens the rider in Teams > Riders, in the same season.
  const riderHref = (rider: { id: string; teamId: string }) => {
    const query = new URLSearchParams({
      tab: "riders",
      // The list beside the rider shows his team.
      roster: rider.teamId,
      season: seasonIdOf(season),
      metrics: "stats",
      rider: rider.id,
    });
    return `${sportPath(sport, "teams")}?${query}`;
  };

  if (riders.length === 0 && individual.length === 0) {
    return <EmptyHistory>No statistics of this competition in Season {season}</EmptyHistory>;
  }
  if (individual.length > 0) {
    return <IndividualStatsTable rows={individual} hrefFor={riderHref} />;
  }

  return (
    <div className="flex min-w-0 flex-col">
      <StatsToolbar
        query={params.stats}
        riders={riders}
        venue="all"
        showVenue={false}
        metrics={params.metrics}
        view={params.view}
        clubLabel={params.kind === "nation" ? "Nations" : "Clubs"}
        hrefFor={(patch) =>
          href({ metrics: patch.metrics ?? params.metrics, view: patch.view ?? params.view })
        }
      />
      <RidersTable
        query={params.stats}
        sortHrefFor={(stats) => href({ stats })}
        riders={riders}
        metrics={params.metrics}
        venue="all"
        view={params.view}
        hrefFor={riderHref}
        showFaults={false}
      />
    </div>
  );
}
