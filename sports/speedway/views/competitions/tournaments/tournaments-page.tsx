import { Suspense, type ReactNode } from "react";

import { getTournamentData } from "@/sports/speedway/api/tournaments";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import { TournamentsFixturesView } from "./tournaments-fixtures-view";
import { TournamentsAside } from "./aside/tournaments-aside";
import { buildTournamentHref, parseTournamentParams } from "./search-params";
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

  const page = (content?: ReactNode) => (
    <CompetitionSkeleton
      sport={sport}
      kind="tournaments"
      searchParams={Promise.resolve(raw)}
      aside={{
        detail: <TournamentsAside params={params} />,
        open: Boolean(params.team),
        closeHref: buildTournamentHref(params, { team: undefined, panel: "path" }),
      }}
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

  // Table: Regio group table comes later; Pairs and Fours are knockout, no table (decision pending).
  if (params.tab === "table") return page(<EmptyTab label="No table yet" />);

  if (params.tab === "stats") return page(<TournamentsStatsView params={params} />);

  return page(<EmptyTab label="Coming soon" />);

}