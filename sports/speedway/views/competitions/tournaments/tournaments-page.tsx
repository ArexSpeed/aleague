import { resolveHistorySeason } from "@/sports/speedway/api/history-store";
import { Suspense, type ReactNode } from "react";

import { getTournamentData, getTournamentsTableView } from "@/sports/speedway/api/tournaments";
import { TournamentsTableView } from "./tournaments-table-view";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import { TournamentsFixturesView } from "./tournaments-fixtures-view";
import { buildTournamentHref, parseTournamentParams } from "./search-params";
import { getTournamentsAside } from "./tournaments-aside";
import { TournamentsStatsView } from "./tournaments-stats-view";
import { RegioFixturesView } from "./regio/regio-fixtures-view";
import {
  getRegioFixturesView,
  getRegioGroupOptions,
  getRegioTableView,
} from "@/sports/speedway/api/regio";
import { RegioTableView } from "./regio/regio-table-view";
import { getCompetitionHistory } from "@/sports/speedway/api/competition-history";
import { SeasonFilter } from "../shared/history/season-filter";
import {
  REGIO_GROUP_OPTIONS,
  RegioHistoryView,
  TournamentsHistoryView,
} from "./tournaments-history-view";
import { RegioGroupFilter } from "./regio/regio-group-filter";

export function TournamentsPage(props: CompetitionViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Ładowanie…</div>}>
      <TournamentsContent {...props} />
    </Suspense>
  );
}

function EmptyTab({ label }: { label: string }) {
  return (
    <div className="text-fg-faint flex flex-1 items-center justify-center py-12 text-sm font-semibold">
      {label}
    </div>
  );
}

async function TournamentsContent({ basePath, searchParams, sport }: CompetitionViewProps) {
  const raw = await searchParams;
  const parsed = parseTournamentParams(raw, basePath, sport);
  const params =
    parsed.tab === "history"
      ? { ...parsed, season: await resolveHistorySeason(parsed.season) }
      : parsed;
  // History has no aside, like in the cup.
  const aside = params.tab === "history" ? undefined : await getTournamentsAside(params);

  const page = (content?: ReactNode) => (
    <CompetitionSkeleton
      sport={sport}
      kind="tournaments"
      searchParams={Promise.resolve(raw)}
      aside={aside}
      filtersExtra={
        params.tab === "history" ? (
          <SeasonFilter
            active={params.season}
            hrefFor={(season) => buildTournamentHref(params, { season })}
          />
        ) : undefined
      }
    >
      {content}
    </CompetitionSkeleton>
  );

  if (params.tab === "history") {
    if (params.competition === "regio") {
      const groups = await Promise.all(
        Array.from({ length: 8 }, async (_, i) => ({
          group: i + 1,
          history: await getCompetitionHistory(
            params.season,
            `tournaments-regio-g${i + 1}` as `tournaments-regio-g${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`,
          ),
        })),
      );
      return page(
        <RegioHistoryView
          group={params.group}
          season={params.season}
          sport={sport}
          filter={<RegioGroupFilter params={params} options={REGIO_GROUP_OPTIONS} />}
          groups={groups}
        />,
      );
    }
    const history = await getCompetitionHistory(params.season, `tournaments-${params.competition}`);
    return page(
      <TournamentsHistoryView
        history={history}
        competition={params.competition}
        season={params.season}
        sport={sport}
      />,
    );
  }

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
      data ? (
        <TournamentsFixturesView params={params} data={data} />
      ) : (
        <EmptyTab label="No fixtures yet" />
      ),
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
    return page(
      view ? (
        <TournamentsTableView view={view} params={params} />
      ) : (
        <EmptyTab label="No table yet" />
      ),
    );
  }

  if (params.tab === "stats") return page(<TournamentsStatsView params={params} />);

  return page(<EmptyTab label="Coming soon" />);
}
