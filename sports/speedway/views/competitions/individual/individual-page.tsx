import { resolveHistorySeason } from "@/sports/speedway/api/history-store";
import { Suspense, type ReactNode } from "react";

import { INDIVIDUAL_DEFINITION } from "@/sports/speedway/data/season";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import {
  getIndividualFixtures,
  getIndividualPool,
  getIndividualTable,
  getNextIndividualRound,
} from "@/sports/speedway/api/individual";
import { GrandPrixView } from "./grand-prix/grand-prix-view";
import { getGrandPrixAside, getIndividualAside } from "./aside/rider-aside";
import { getGrandPrixTable } from "@/sports/speedway/api/grand-prix";
import { IndividualFixturesView } from "./individual-fixtures-view";
import { IndividualRoundSimBar } from "./individual-sim-bar";
import { IndividualSquadEditor } from "./individual-squad-editor";
import { IndividualTableView } from "./individual-table-view";
import { IndividualToolbar } from "./individual-toolbar";
import { buildIndividualHref, isGrandPrixField, parseIndividualParams } from "./search-params";
import { getCompetitionHistory } from "@/sports/speedway/api/competition-history";
import { SeasonFilter } from "../shared/history/season-filter";
import { IndividualHistoryView } from "./individual-history-view";

export function IndividualPage(props: CompetitionViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <IndividualContent {...props} />
    </Suspense>
  );
}

async function IndividualContent({ searchParams, sport }: CompetitionViewProps) {
  const raw = await searchParams;
  const parsed = parseIndividualParams(raw);
  const params =
    parsed.tab === "history"
      ? { ...parsed, season: await resolveHistorySeason(parsed.season) }
      : parsed;

  const page = (
    content?: ReactNode,
    aside?: Parameters<typeof CompetitionSkeleton>[0]["aside"],
  ) => (
    <CompetitionSkeleton
      sport={sport}
      kind="individual"
      searchParams={Promise.resolve(raw)}
      aside={aside}
      filtersExtra={
        params.tab === "history" ? (
          <SeasonFilter
            active={params.season}
            hrefFor={(season) => buildIndividualHref(params, { season })}
          />
        ) : undefined
      }
    >
      {content}
    </CompetitionSkeleton>
  );

  if (params.tab === "history") {
    // The Grand Prix qualifier (GPE) is not in the archive: the view shows "No data".
    const history =
      params.country === "gpe"
        ? null
        : await getCompetitionHistory(
            params.season,
            params.country === "gp"
              ? `individual-gp-${params.division}`
              : `individual-country-${params.country}-${params.division}`,
          );
    return page(
      <IndividualHistoryView
        history={history}
        season={params.season}
        field={params.country}
        division={params.division}
        view={params.view}
        toolbar={<IndividualToolbar params={params} withSchedule={false} />}
        prefix={params.country === "gp" ? "R" : "T"}
        sport={sport}
      />,
    );
  }

  if (isGrandPrixField(params.country)) {
    if (params.tab !== "table" && params.tab !== "fixtures") return page();
    // Only the GP has the rider panel, the GPE table stays without it.
    const gpTable = params.country === "gp" ? await getGrandPrixTable(params.division) : null;
    return page(
      <GrandPrixView field={params.country} params={params} table={gpTable} />,
      gpTable ? getGrandPrixAside(params, gpTable) : undefined,
    );
  }

  const showAside = params.tab === "table" || params.tab === "fixtures";
  const table = await getIndividualTable(params.country, params.division);
  const aside = showAside ? getIndividualAside(params, table) : undefined;

  if (params.tab === "table") {
    const pool = table.cycle.locked ? [] : await getIndividualPool(params.country, params.division);
    return page(
      <div className="mt-1 min-w-0">
        <IndividualToolbar params={params} withSchedule={false} />
        {table.cycle.locked ? null : (
          <IndividualSquadEditor
            key={`${params.country}-${params.division}-${table.cycle.riders.map((rider) => rider.id).join(",")}`}
            country={params.country}
            division={params.division}
            pool={pool}
            selected={table.cycle.riders.map((rider) => rider.id)}
            count={INDIVIDUAL_DEFINITION.ridersPerTournament}
            manual={table.cycle.manual}
          />
        )}
        <IndividualTableView view={table} params={params} />
      </div>,
      aside,
    );
  }

  if (params.tab === "fixtures") {
    return page(
      <div className="mt-1 min-w-0">
        <IndividualToolbar params={params} withSchedule />
        <IndividualRoundSimBar
          division={params.division}
          round={await getNextIndividualRound(params.division)}
        />
        <IndividualFixturesView
          tournaments={await getIndividualFixtures(params.country, params.division)}
          params={params}
        />
      </div>,
      aside,
    );
  }

  return page();
}
