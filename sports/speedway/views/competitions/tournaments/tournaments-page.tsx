import { Suspense, type ReactNode } from "react";

import { getTournamentData, getTournamentsTableView } from "@/sports/speedway/api/tournaments";
import { TournamentsTableView } from "./tournaments-table-view";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import { TournamentsFixturesView } from "./tournaments-fixtures-view";
import { parseTournamentParams } from "./search-params";
import { getTournamentsAside } from "./tournaments-aside";
import { TournamentsStatsView } from "./tournaments-stats-view";
import { RegioFixturesView } from "./regio/regio-fixtures-view";
import {
  getRegioFixturesView,
  getRegioGroupOptions,
  getRegioTableView,
} from "@/sports/speedway/api/regio";
import { RegioTableView } from "./regio/regio-table-view";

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
    if (params.competition === "regio") {
      const [data, groupOptions] = await Promise.all([
        getRegioFixturesView(params.round, params.group),
        getRegioGroupOptions(),
      ]);
      return page(<RegioFixturesView params={params} data={data} groupOptions={groupOptions} />);
    }
    const data = await getTournamentData(params.competition, params.round, params.preview);
    return page(
      data ? <TournamentsFixturesView params={params} data={data} /> : <EmptyTab label="No fixtures yet" />,
    );
  }

  if (params.tab === "table") {
    if (params.competition === "regio") {
      const [data, groupOptions] = await Promise.all([
        getRegioTableView(params.group),
        getRegioGroupOptions(),
      ]);
      return page(<RegioTableView params={params} data={data} groupOptions={groupOptions} />);
    }
    const view = await getTournamentsTableView(params.competition);
    return page(view ? <TournamentsTableView view={view} params={params} /> : <EmptyTab label="No table yet" />);
  }

  if (params.tab === "stats") return page(<TournamentsStatsView params={params} />);

  return page(<EmptyTab label="Coming soon" />);

}