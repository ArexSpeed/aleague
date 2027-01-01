import { Suspense } from "react";

import { MasterDetail } from "@/components/layout/master-detail";
import { ScrollArea } from "@/components/layout/scroll-area";
import { TabNav } from "@/components/tabs/tab-nav";
import { resolveHistorySeason } from "@/sports/speedway/api/history-store";
import type { HistoryViewProps } from "@/sports/types";
import { HistoryFilters } from "./history-filters";
import { HISTORY_TABS, historyHref, parseHistoryParams } from "./search-params";
import { MedalsTab } from "./tabs/medals/medals-tab";
import { RecordsTab } from "./tabs/records/records-tab";
import { ResultsTab } from "./tabs/results/results-tab";
import { StatsTab } from "./tabs/stats/stats-tab";
import { VersusTab } from "./tabs/versus/versus-tab";

/** Speedway > History: finished seasons (results, statistics, medals, records, versus). */
export function HistoryPage(props: HistoryViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <HistoryContent {...props} />
    </Suspense>
  );
}

async function HistoryContent({ searchParams, sport, basePath }: HistoryViewProps) {
  const parsed = parseHistoryParams(await searchParams, sport);
  const params =
    parsed.tab === "results" || parsed.tab === "stats"
      ? { ...parsed, season: await resolveHistorySeason(parsed.season) }
      : parsed;

  const master = (
    <>
      <TabNav
        label="History sections"
        active={params.tab}
        tabs={HISTORY_TABS.map((tab) => ({
          ...tab,
          href: historyHref(sport, { ...params, tab: tab.id }),
        }))}
      />
      <ScrollArea key={params.tab}>
        {params.tab === "versus" ? null : <HistoryFilters params={params} />}
        {params.tab === "results" ? (
          <ResultsTab params={params} />
        ) : params.tab === "stats" ? (
          <StatsTab params={params} />
        ) : params.tab === "medals" ? (
          <MedalsTab params={params} />
        ) : params.tab === "records" ? (
          <RecordsTab params={params} />
        ) : (
          <VersusTab params={params} />
        )}
      </ScrollArea>
    </>
  );

  return (
    <MasterDetail
      scrollMaster={false}
      master={master}
      detail={null}
      detailOpen={false}
      closeHref={basePath}
    />
  );
}
