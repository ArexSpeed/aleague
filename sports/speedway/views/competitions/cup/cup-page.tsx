import { resolveHistorySeason } from "@/sports/speedway/api/history-store";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { todayIso } from "@/lib/format";
import { getCupFixturesView, getCupTableView } from "@/sports/speedway/api/cup";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import { getCupAside } from "./cup-aside";
import { CupFixturesView } from "./cup-fixtures-view";
import { CupSimBar } from "./cup-sim-bar";
import { CupTableView } from "./cup-table-view";
import { CupToolbar } from "./cup-toolbar";
import { buildCupHref, parseCupParams } from "./search-params";
import { CupStatsView } from "./cup-stats-view";
import { teamPath } from "@/lib/paths";
import { getSuperCupFieldView, getSuperCupFixturesView } from "@/sports/speedway/api/supercup";
import { SuperCupStatsView } from "./supercup-stats-view";
import { SuperCupFieldView } from "./supercup-field-view";
import { getCompetitionHistory } from "@/sports/speedway/api/competition-history";
import { SeasonFilter } from "../shared/history/season-filter";
import { CupHistoryView } from "./cup-history-view";

export function CupPage(props: CompetitionViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Ładowanie…</div>}>
      <CupContent {...props} />
    </Suspense>
  );
}

async function CupContent({ searchParams, sport }: CompetitionViewProps) {
  const raw = await searchParams;
  const parsed = parseCupParams(raw);
  const params =
    parsed.tab === "history"
      ? { ...parsed, season: await resolveHistorySeason(parsed.season) }
      : parsed;

  const hasAside =
    params.competition === "cup" &&
    (params.tab === "table" || params.tab === "fixtures" || params.tab === "stats");
  const aside = hasAside ? await getCupAside(params) : undefined;

  const page = (content?: ReactNode) => (
    <CompetitionSkeleton
      sport={sport}
      kind="cup"
      searchParams={Promise.resolve(raw)}
      aside={aside}
      tabLabels={params.competition === "supercup" ? { table: "Field" } : undefined}
      filtersExtra={
        params.tab === "history" ? (
          <SeasonFilter
            active={params.season}
            hrefFor={(season) => buildCupHref(params, { season })}
          />
        ) : undefined
      }
    >
      {content}
    </CompetitionSkeleton>
  );

  if (params.tab === "history") {
    const history = await getCompetitionHistory(
      params.season,
      params.competition === "supercup" ? "cup-supercup" : "cup-cup",
    );
    return page(
      <CupHistoryView
        history={history}
        competition={params.competition}
        season={params.season}
        sport={sport}
      />,
    );
  }

  if (params.competition === "supercup") {
    // The first tab of the SuperCup is the list of clubs.
    if (params.tab === "table") {
      return page(<SuperCupFieldView view={await getSuperCupFieldView()} />);
    }
    if (params.tab === "fixtures") {
      await connection();
      const view = await getSuperCupFixturesView();
      return page(
        <div className="mt-1 min-w-0">
          <CupToolbar params={params} withSchedule />
          {view.nextRound ? (
            <CupSimBar
              competition="supercup"
              roundId={view.nextRound.id}
              label={view.nextRound.label}
            />
          ) : null}
          <CupFixturesView
            view={view}
            params={params}
            today={todayIso()}
            teamHref={(team) => teamPath("speedway", team)}
          />
        </div>,
      );
    }
    if (params.tab === "stats") {
      return page(<SuperCupStatsView params={params} />);
    }
    return page();
  }

  if (params.tab === "table") {
    return page(
      <div className="mt-1 min-w-0">
        <CupToolbar params={params} withSchedule={false} />
        <CupTableView view={await getCupTableView()} params={params} />
      </div>,
    );
  }

  if (params.tab === "fixtures") {
    await connection();
    const today = todayIso();
    const view = await getCupFixturesView();
    return page(
      <div className="mt-1 min-w-0">
        <CupToolbar params={params} withSchedule />
        {view.nextRound ? (
          <CupSimBar roundId={view.nextRound.id} label={view.nextRound.label} />
        ) : null}
        <CupFixturesView view={view} params={params} today={today} />
      </div>,
    );
  }

  if (params.tab === "stats") {
    return page(<CupStatsView params={params} />);
  }

  return page();
}
