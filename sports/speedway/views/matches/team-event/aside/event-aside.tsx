import { TabNav } from "@/components/tabs/tab-nav";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { buildEventHref, EVENT_PANEL_TABS, type EventParams } from "../event-params";
import { HeatPanel } from "./heat-panel";
import { PointsPanel } from "./points-panel";
import { RiderPanel } from "./rider-panel";
import { StatsPanel } from "./stats-panel";

/**
 * Detail part of the match page. What it shows follows what the user clicked
 * (a rider -> Rider, a heat -> Heat). The close button comes from MasterDetail.
 */
export function EventAside({ match, params }: { match: EventMatchView; params: EventParams }) {
  const active = params.panel ?? "points";

  return (
    <div className="flex flex-col select-none">
      <header className="shrink-0 pb-3">
        <p className="flex items-center gap-2 text-[10px] font-black tracking-widest text-brand uppercase">
          <span className="size-2 rounded-full bg-brand" aria-hidden />
          Match report
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-black text-fg uppercase">
            {match.title} · {match.label}
          </span>
          <span className="shrink-0 rounded-lg bg-fg/10 px-2 py-0.5 text-center font-mono text-sm font-black text-fg">
            {match.heatsPlayed}/{match.heatsTotal}
          </span>
        </div>
      </header>

      <TabNav
        variant="aside"
        label="Match report"
        active={active}
        tabs={EVENT_PANEL_TABS.map((tab) => ({
          id: tab.id,
          label: tab.label,
          href: buildEventHref(params, { panel: tab.id }),
        }))}
      />

      {active === "points" ? <PointsPanel match={match} params={params} /> : null}
      {active === "rider" ? <RiderPanel match={match} params={params} /> : null}
      {active === "heat" ? <HeatPanel match={match} params={params} /> : null}
      {active === "stats" ? <StatsPanel match={match} params={params} /> : null}
    </div>
  );
}
