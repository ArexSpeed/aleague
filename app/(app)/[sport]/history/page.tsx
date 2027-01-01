import { Suspense } from "react";

import { sportPath } from "@/lib/paths";
import { requireSport } from "@/sports/registry";
import type { RawSearchParams } from "@/sports/types";
import { ensureSeason } from "@/sports/speedway/sim/ensure-season";

type HistoryRouteProps = {
  params: Promise<{ sport: string }>;
  searchParams: Promise<RawSearchParams>;
};

export default function HistoryRoute(props: HistoryRouteProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <HistoryRouteContent {...props} />
    </Suspense>
  );
}

async function HistoryRouteContent({ params, searchParams }: HistoryRouteProps) {
  await ensureSeason();
  const { sport } = await params;
  const { config, HistoryView } = requireSport(sport);

  return (
    <HistoryView
      sport={config.id}
      basePath={sportPath(config.id, "history")}
      searchParams={searchParams}
    />
  );
}
