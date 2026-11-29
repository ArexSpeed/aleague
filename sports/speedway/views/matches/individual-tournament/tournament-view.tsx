import { ScrollArea } from "@/components/layout/scroll-area";
import { TabNav } from "@/components/tabs/tab-nav";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { BackLink } from "./back-link";
import { HeatsTab } from "./tabs/heats-tab";
import { InfoTab } from "./tabs/info-tab";
import { RidersTab } from "./tabs/riders-tab";
import { buildTournamentHref, TOURNAMENT_TABS, type TournamentParams } from "./tournament-params";

/** Master part of the tournament page: tabs stay fixed, the active tab scrolls in one ScrollArea. */
export function TournamentView({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  return (
    <>
      <div className="flex shrink-0 items-start gap-3">
        <div className="min-w-0 flex-1">
          <TabNav
            label="Tournament sections"
            active={params.tab}
            tabs={TOURNAMENT_TABS.map((tab) => ({
              ...tab,
              href: buildTournamentHref(params, { tab: tab.id }),
            }))}
          />
        </div>
        <BackLink sport={params.sport} tournament={tournament} />
      </div>

      {/* key: a new tab starts at the top */}
      <ScrollArea key={params.tab}>
        {params.tab === "info" ? <InfoTab tournament={tournament} params={params} /> : null}
        {params.tab === "riders" ? <RidersTab tournament={tournament} params={params} /> : null}
        {params.tab === "heats" ? <HeatsTab tournament={tournament} params={params} /> : null}
        {params.tab === "stats" ? (
          <div className="flex flex-1 items-center justify-center text-sm font-semibold text-fg-faint">
            Stats: coming soon
          </div>
        ) : null}
      </ScrollArea>
    </>
  );
}