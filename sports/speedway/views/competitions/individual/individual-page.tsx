import { Suspense, type ReactNode } from "react";

import { INDIVIDUAL_DEFINITION } from "@/sports/speedway/data/season";
import type { CompetitionViewProps } from "@/sports/types";
import { CompetitionSkeleton } from "../competition-skeleton";
import {
  getIndividualFixtures,
  getIndividualPool,
  getIndividualTable,
} from "@/sports/speedway/api/individual";
import { GrandPrixView } from "./grand-prix/grand-prix-view";
import { getIndividualAside } from "./individual-aside";
import { IndividualFixturesView } from "./individual-fixtures-view";
import { IndividualSquadEditor } from "./individual-squad-editor";
import { IndividualTableView } from "./individual-table-view";
import { IndividualToolbar } from "./individual-toolbar";
import { isGrandPrixField, parseIndividualParams } from "./search-params";

export function IndividualPage(props: CompetitionViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <IndividualContent {...props} />
    </Suspense>
  );
}

async function IndividualContent({ searchParams, sport }: CompetitionViewProps) {
  const raw = await searchParams;
  const params = parseIndividualParams(raw);

  const page = (content?: ReactNode, aside?: Parameters<typeof CompetitionSkeleton>[0]["aside"]) => (
    <CompetitionSkeleton sport={sport} kind="individual" searchParams={Promise.resolve(raw)} aside={aside}>
      {content}
    </CompetitionSkeleton>
  );

  if (params.competition !== "country") {
    return page(
      <div className="flex flex-1 items-center justify-center text-sm font-semibold text-fg-faint">
        Not defined yet
      </div>,
    );
  }

  if (isGrandPrixField(params.country)) {
    if (params.tab !== "table" && params.tab !== "fixtures") return page();
    return page(<GrandPrixView field={params.country} params={params} />);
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
