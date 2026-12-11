import type { ReactNode } from "react";

import { TabNav } from "@/components/tabs/tab-nav";
import { LinkSelect } from "@/components/toggle/link-select";
import type { Venue } from "@/components/toggle/venue-toggle";
import type { ClubPanelData } from "@/sports/speedway/api/club-panel";
import { speedwayConfig } from "@/sports/speedway/config";
import { PANEL_TABS, type PanelTab } from "./panel-tabs";
import { TeamDetails } from "./team/team-details";
import { TeamGames } from "./team/team-games";
import { TeamRiders } from "./team/team-riders";
import { TeamStats } from "./team/team-stats";
import { ClubHeader } from "./club-header";

/** Tab labels. "Riders" comes from the sport vocabulary, the rest is the same for every sport. */
const PANEL_LABELS: Record<PanelTab, string> = {
  stats: "Stats",
  games: "Games",
  riders: speedwayConfig.labels.participants,
  details: "Details",
};

export type PanelSourceOption<S extends string = string> = { id: S; label: string };

type TeamPanelViewProps<S extends string> = {
  /** Already loaded (clubs: getClubPanelData, nations: getNationPanelData). */
  data: ClubPanelData;
  /** Options of the Competition selector. */
  sources: readonly PanelSourceOption<S>[];
  panel: PanelTab;
  venue: Venue;
  /** Link to the current page with another tab or source; the page keeps the rest of its params. */
  hrefFor: (patch: { panel?: PanelTab; source?: S }) => string;
  /** League points and bonus columns in Stats. Default (as before): only for the "league" source. */
  showLeaguePoints?: boolean;
  /** Counter in the Games tab. Default (as before): "rounds" for the "league" source, else "matches". */
  gamesUnit?: "rounds" | "matches";
  /** Replaces the club "Details" tab (nations have their own). */
  details?: ReactNode;
  /** Replaces the "Stats" tab: Won / Draw / Lose do not fit a tournament (nation 4Teams and Pairs). */
  statsContent?: ReactNode;
  /** Replaces the "Games" tab: a tournament match has no opponent and no score. */
  gamesContent?: ReactNode;
};

/**
 * Detail part for a selected team, the same for clubs and nations: header, competition selector,
 * tabs. The close button is rendered by MasterDetail, so the header leaves room for it on the right.
 */
export function TeamPanelView<S extends string>({
  data,
  sources,
  panel,
  venue,
  hrefFor,
  showLeaguePoints,
  gamesUnit,
  details,
  statsContent,
  gamesContent,
}: TeamPanelViewProps<S>) {
  const { team } = data;
  const isLeague = data.source === "league";
  const withPoints = showLeaguePoints ?? isLeague;
  const unit = gamesUnit ?? (isLeague ? "rounds" : "matches");

  return (
    <div className="flex flex-col select-none">
      <ClubHeader name={team.name} short={team.short} color={team.color} icon={team.icon} />

      <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
        <span className="text-fg-faint text-[10px] font-bold tracking-wider uppercase">
          Competition
        </span>
        <LinkSelect
          label="Competition"
          value={data.source}
          options={sources.map((source) => ({
            value: source.id,
            label: source.label,
            href: hrefFor({ source: source.id }),
          }))}
        />
      </div>

      <TabNav
        variant="aside"
        label="Szczegóły drużyny"
        active={panel}
        tabs={PANEL_TABS.map((id) => ({
          id,
          label: PANEL_LABELS[id],
          href: hrefFor({ panel: id }),
        }))}
      />

      {panel === "stats"
        ? (statsContent ?? (
            <TeamStats place={data.place} stats={data.stats} showLeaguePoints={withPoints} />
          ))
        : null}
      {panel === "games"
        ? (gamesContent ?? (
            <TeamGames
              title={`Games: ${team.name}`}
              countLabel={`${data.games.length} ${unit}`}
              games={data.games}
            />
          ))
        : null}
      {panel === "riders" ? <TeamRiders riders={data.riders} venue={venue} /> : null}
      {panel === "details" ? (details ?? <TeamDetails team={team} place={data.place} />) : null}
    </div>
  );
}
