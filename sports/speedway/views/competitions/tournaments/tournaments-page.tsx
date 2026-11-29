import { Suspense, type ReactNode } from "react";

import { getTournamentData, getTournamentsTableView } from "@/sports/speedway/api/tournaments";
import { TournamentsTableView } from "./tournaments-table-view";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import { TournamentsFixturesView } from "./tournaments-fixtures-view";
import { parseTournamentParams } from "./search-params";
import { getTournamentsAside } from "./tournaments-aside";
import { TournamentsStatsView } from "./tournaments-stats-view";

export function TournamentsPage(props: CompetitionViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Ładowanie…</div>}>
      <TournamentsContent {...props} />
    </Suspense>
  );
}

function EmptyTab({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
      {label}
    </div>
  );
}

async function TournamentsContent({ basePath, searchParams, sport }: CompetitionViewProps) {
  const raw = await searchParams;
  const params = parseTournamentParams(raw, basePath, sport);
    // History has no aside, like in the cup.
  const aside = params.tab === "history" ? undefined : await getTournamentsAside(params);

  const page = (content?: ReactNode) => (
    <CompetitionSkeleton
      sport={sport}
      kind="tournaments"
      searchParams={Promise.resolve(raw)}
      aside={aside}
    >
      {content}
    </CompetitionSkeleton>
  );

    // History: the skeleton's "No data yet".
  if (params.tab === "history") return page();

  if (params.tab === "fixtures") {
    if (params.competition !== "regio") {
      const data = await getTournamentData(params.competition, params.round, params.preview);
      if (data && !("isRegio" in data)) {
        return page(<TournamentsFixturesView params={params} data={data} />);
      }
    }
    // Regio: rounds 1-6 and Final come with the Regio fixtures task.
    return page(<EmptyTab label="No fixtures yet" />);
  }

  if (params.tab === "table") {
    const view = params.competition === "regio" ? null : await getTournamentsTableView(params.competition);
    return page(view ? <TournamentsTableView view={view} params={params} /> : <EmptyTab label="No table yet" />);
  }

  if (params.tab === "stats") return page(<TournamentsStatsView params={params} />);

  return page(<EmptyTab label="Coming soon" />);

}