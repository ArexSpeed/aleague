import type { ReactNode } from "react";
import { ScrollArea } from "@/components/layout/scroll-area";
import { TabNav } from "@/components/tabs/tab-nav";
import { LeagueFilters } from "./league-filters";
import { buildLeagueHref, LEAGUE_TABS, type LeagueParams, type LeagueTab } from "./search-params";
import { FixturesTab } from "./tabs/fixtures/fixtures-tab";
import { StandingsTab } from "./tabs/table/standings-tab";
import { StandingsToolbar } from "./tabs/table/standings-toolbar";
import { HistoryTab } from "./tabs/history/history-tab";
import { StatsTab } from "./tabs/stats/stats-tab";
import { NationGamesView } from "../nations/nation-games-view";
import { EventsFixturesView } from "../nations/events/events-fixtures-view";
import { EventsTableView } from "../nations/events/events-table-view";
import { EventsStatsView } from "../nations/events/events-stats-view";
import { NationHistoryTab } from "../nations/nation-history-tab";

/** Nation 4Teams and Pairs: multi-nation matches with their own views. */
function eventCompetition(params: LeagueParams): "fours" | "pairs" | null {
  if (params.kind !== "nation") return null;
  return params.competition === "fours" || params.competition === "pairs"
    ? params.competition
    : null;
}

/** What each master tab renders. A new tab = one entry here + one id in LEAGUE_TABS. */
const TAB_CONTENT: Record<LeagueTab, (params: LeagueParams) => ReactNode> = {
  table: (params) => {
    const event = eventCompetition(params);
    return event ? (
      <EventsTableView params={params} competition={event} />
    ) : (
      <StandingsTab params={params} />
    );
  },
  fixtures: (params) => {
    const event = eventCompetition(params);
    return event ? (
      <EventsFixturesView params={params} competition={event} />
    ) : (
      <FixturesTab params={params} />
    );
  },
  stats: (params) => {
    const event = eventCompetition(params);
    return event ? (
      <EventsStatsView params={params} competition={event} />
    ) : (
      <StatsTab params={params} />
    );
  },
  history: (params) => {
    const props = {
      sport: params.sport,
      season: params.season,
      venue: params.venue,
      view: params.view,
      toolbar: (
        <StandingsToolbar
          venue={params.venue}
          view={params.view}
          venueHref={(venue) => buildLeagueHref(params, { venue })}
          viewHref={(view) => buildLeagueHref(params, { view })}
        />
      ),
    };
    return params.kind !== "nation" ? (
      <HistoryTab {...props} group={params.group} />
    ) : (
      <NationHistoryTab
        {...props}
        competition={params.competition ?? "league"}
        category={params.category}
      />
    );
  },
  groups: (params) => <NationGamesView activeTab="groups" params={params} />,
  final: (params) => <NationGamesView activeTab="final" params={params} />,
};

/** Master part of the league page: tabs, shared filters, and the active tab's content. */
export function LeagueView({ params }: { params: LeagueParams }) {
  const isGames = params.kind === "nation" && params.competition === "games";
  const tabs = isGames
    ? [
        {
          id: "groups",
          label: "Groups",
          href: buildLeagueHref(params, { tab: "groups", team: undefined }),
        },
        {
          id: "final",
          label: "Final",
          href: buildLeagueHref(params, { tab: "final", team: undefined }),
        },
        {
          id: "history",
          label: "History",
          href: buildLeagueHref(params, { tab: "history", team: undefined }),
        },
      ]
    : LEAGUE_TABS.filter((tab) => !["groups", "final"].includes(tab.id)).map((tab) => ({
        ...tab,
        href: buildLeagueHref(params, { tab: tab.id, team: undefined }),
      }));

  return (
    <>
      <TabNav label="Competition sections" active={params.tab} tabs={tabs} />
      <ScrollArea key={params.tab}>
        <LeagueFilters params={params} />
        {isGames && params.tab !== "history" ? (
          <NationGamesView activeTab={params.tab} params={params} />
        ) : (
          TAB_CONTENT[params.tab](params)
        )}
      </ScrollArea>
    </>
  );
}
