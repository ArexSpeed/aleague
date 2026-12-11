import type { ReactNode } from "react";

import { pickOne } from "@/lib/url-state";
import { getLeagueTeam, getLeagueTeams } from "@/sports/speedway/api/league";
import { getNationPanelData } from "@/sports/speedway/api/nation-panel";
import {
  CLUB_STATS_SOURCES,
  NATION_STATS_SOURCE_LABELS,
  NATION_STATS_SOURCES,
  type NationStatsSource,
} from "@/sports/speedway/competitions-config";
import { NationDetails } from "@/sports/speedway/views/competitions/nations/nation-details";
import { panelParts } from "@/sports/speedway/views/competitions/shared/aside/panel-tabs";
import { TeamPanel } from "@/sports/speedway/views/competitions/shared/aside/team-panel";
import { TeamPanelView } from "@/sports/speedway/views/competitions/shared/aside/team-panel-view";
import { EventGames } from "@/sports/speedway/views/competitions/shared/aside/team/event-games";
import { EventStats } from "@/sports/speedway/views/competitions/shared/aside/team/event-stats";
import { buildLeagueHref, defaultSource, type LeagueParams } from "../search-params";

export type LeagueAside = {
  /** Always rendered on lg+ (fallback when nothing is selected). */
  detail: ReactNode | null;
  /** Mobile drawer: open only when the user picked something (URL param). */
  open: boolean;
  closeHref: string;
};

const NATION_SOURCE_OPTIONS = NATION_STATS_SOURCES.map((id) => ({
  id,
  label: NATION_STATS_SOURCE_LABELS[id],
}));

/** Sources that have a points table (Stats shows Bonus and Points); Fours and Pairs have classifications instead. */
const NATION_POINTS_SOURCES: readonly NationStatsSource[] = ["league", "junior", "games"];

/** Shown when no nation is selected. */
const DEFAULT_NATION = "ARK";

export async function getLeagueAside(params: LeagueParams): Promise<LeagueAside> {
  const closeHref = buildLeagueHref(params, { team: undefined, panel: "stats" });

  if (params.kind === "nation") {
    const source = pickOne(
      NATION_STATS_SOURCES,
      params.source,
      defaultSource("nation", params.competition, params.category) as NationStatsSource,
    );
    const parts = panelParts(params.panel);
    const selected = params.team ? await getNationPanelData(params.team, source, parts) : null;
    const data = selected ?? (await getNationPanelData(DEFAULT_NATION, source, parts));

    return {
      detail: data ? (
        <TeamPanelView
          data={data}
          sources={NATION_SOURCE_OPTIONS}
          panel={params.panel}
          venue={params.venue}
          showLeaguePoints={NATION_POINTS_SOURCES.includes(source)}
          gamesUnit={source === "league" || source === "junior" ? "rounds" : "matches"}
          details={<NationDetails team={data.team} />}
          statsContent={data.event ? <EventStats stats={data.event.stats} /> : undefined}
          gamesContent={
            data.event ? (
              <EventGames title={`Games: ${data.team.name}`} games={data.event.games} />
            ) : undefined
          }
          hrefFor={(patch) => buildLeagueHref(params, patch)}
        />
      ) : null,
      open: selected !== null,
      closeHref,
    };
  }

  const selected = params.team ? await getLeagueTeam(params.team) : null;
  const team = selected ?? (await getLeagueTeams(params.group))[0] ?? null;

  return {
    detail: team ? (
      <TeamPanel
        clubId={team.id}
        source={pickOne(CLUB_STATS_SOURCES, params.source, "league")}
        panel={params.panel}
        venue={params.venue}
        hrefFor={(patch) => buildLeagueHref(params, patch)}
      />
    ) : null,
    open: selected !== null,
    closeHref,
  };
}
