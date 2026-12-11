import { ScrollArea } from "@/components/layout/scroll-area";
import { TabNav } from "@/components/tabs/tab-nav";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { BackLink } from "./back-link";
import { buildEventHref, EVENT_TABS, type EventParams } from "./event-params";
import { HeatsTab } from "./tabs/heats-tab";
import { InfoTab } from "./tabs/info-tab";
import { SquadsTab } from "./tabs/squads-tab";

function ComingSoon({ children }: { children: string }) {
  return (
    <div className="text-fg-faint flex flex-1 items-center justify-center p-6 text-sm font-semibold">
      {children}
    </div>
  );
}

/** Master part of the match page: tabs stay fixed, the active tab scrolls in one ScrollArea. */
export function EventView({ match, params }: { match: EventMatchView; params: EventParams }) {
  return (
    <>
      <div className="flex shrink-0 items-start gap-3">
        <div className="min-w-0 flex-1">
          <TabNav
            label="Match sections"
            active={params.tab}
            tabs={EVENT_TABS.map((tab) => ({
              ...tab,
              href: buildEventHref(params, { tab: tab.id }),
            }))}
          />
        </div>
        <BackLink sport={params.sport} match={match} />
      </div>

      {/* key: a new tab starts at the top */}
      <ScrollArea key={params.tab}>
        {params.tab === "info" ? <InfoTab match={match} params={params} /> : null}
        {params.tab === "squads" ? <SquadsTab match={match} /> : null}
        {params.tab === "heats" ? <HeatsTab match={match} params={params} /> : null}
        {params.tab === "table" ? <ComingSoon>Table: coming soon</ComingSoon> : null}
      </ScrollArea>
    </>
  );
}
