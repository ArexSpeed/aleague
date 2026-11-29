import { TabNav } from "@/components/tabs/tab-nav";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { buildTournamentHref, PANEL_TABS, type TournamentParams } from "../tournament-params";
import { AsideHeader } from "./aside-header";
import { HeatPanel } from "./heat-panel";
import { PointsPanel } from "./points-panel";
import { RiderPanel } from "./rider-panel";

/**
 * Detail part of the tournament page. What it shows follows what the user clicked
 * (a rider -> Rider, a heat -> Heat). The close button comes from MasterDetail.
 */
export function TournamentAside({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const active = params.panel ?? "points";

  return (
    <div className="flex flex-col select-none">
      <AsideHeader tournament={tournament} />

      <TabNav
        variant="aside"
        label="Tournament report"
        active={active}
        tabs={PANEL_TABS.map((tab) => ({
          id: tab.id,
          label: tab.label,
          href: buildTournamentHref(params, { panel: tab.id }),
        }))}
      />

      {active === "points" ? <PointsPanel tournament={tournament} params={params} /> : null}
      {active === "rider" ? <RiderPanel tournament={tournament} params={params} /> : null}
      {active === "heat" ? <HeatPanel tournament={tournament} params={params} /> : null}
      {active === "stats" ? (
        <p className="mt-6 text-center text-sm font-semibold text-fg-faint">Stats: coming soon</p>
      ) : null}
    </div>
  );
}