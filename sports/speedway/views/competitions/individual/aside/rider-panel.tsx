import { TabNav } from "@/components/tabs/tab-nav";
import { RIDER_PANEL_TABS, type RiderPanelTab } from "../search-params";
import { RiderDetails } from "./rider-details";
import { RiderStats } from "./rider-stats";
import { RiderTournaments } from "./rider-tournaments";
import type { RiderPanelData } from "./types";

const PANEL_LABELS: Record<RiderPanelTab, string> = {
  stats: "Stats",
  tournaments: "Tournaments",
  details: "Details",
};

export function RiderPanel({
  rider,
  panel,
  hrefFor,
}: {
  rider: RiderPanelData;
  panel: RiderPanelTab;
  hrefFor: (panel: RiderPanelTab) => string;
}) {
  return (
    <div className="flex flex-col select-none">
      <header className="flex shrink-0 flex-col pr-9 pb-3">
        <h2 className="truncate text-base font-black tracking-wide text-fg uppercase sm:text-lg">
          {rider.name}
        </h2>
        <span className="text-[10px] font-bold text-fg-faint uppercase">
          {rider.nation.code} · {rider.age} y/o
        </span>
      </header>

      <TabNav
        variant="aside"
        label="Rider details"
        active={panel}
        tabs={RIDER_PANEL_TABS.map((id) => ({ id, label: PANEL_LABELS[id], href: hrefFor(id) }))}
      />

      {panel === "stats" ? <RiderStats rider={rider} /> : null}
      {panel === "tournaments" ? <RiderTournaments results={rider.results} /> : null}
      {panel === "details" ? <RiderDetails rider={rider} /> : null}
    </div>
  );
}