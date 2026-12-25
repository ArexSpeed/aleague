import type { ReactNode } from "react";

import { TeamLogo } from "@/components/data/team-logo";
import { TabNav } from "@/components/tabs/tab-nav";
import { getClubCards, getNations, getTeamEntry } from "@/sports/speedway/api/teams";
import type { ClubCardData, NationCardData } from "@/sports/speedway/types/teams";
import { buildTeamsHref, PANEL_TABS, type TeamsParams } from "../teams-params";
import {
  ClubHistoryPanel,
  ClubInfoPanel,
  ClubRidersPanel,
  ClubStatsPanel,
} from "./club-panels";
import { NationRidersPanel } from "./nation-riders-panel";
import { getRiderAside } from "./rider/rider-aside";
import { HistoryPanel, InfoPanel, StatsPanel } from "./team-panels";

export type TeamsAside = { detail: ReactNode | null; open: boolean; closeHref: string };

/** Aside for Clubs, Nations and Riders. Competition gets its own aside later (none for now). */
export async function getTeamsAside(params: TeamsParams): Promise<TeamsAside> {
  const closeHref = buildTeamsHref(params, { team: undefined, panel: undefined });
  if (params.tab === "nations") return getNationsAside(params, closeHref);
  if (params.tab === "riders") return getRiderAside(params);
  if (params.tab !== "clubs") return { detail: null, open: false, closeHref };

  // Real clubs (clubs.json). Nothing selected: the aside still shows the first club on lg+, closed on mobile.
  const clubs = await getClubCards("all");
  const selected = clubs.find((club) => club.id === params.team) ?? null;
  const club = selected ?? clubs[0] ?? null;

  return {
    detail: club ? <ClubPanel club={club} params={params} /> : null,
    open: selected !== null,
    closeHref,
  };
}

/**
 * Nations come from nations.json (the same list as the cards), so every card opens its aside.
 * The mock entries (stadium, staff, history) exist for a few nations only and fill Info / Stats / History.
 */
async function getNationsAside(params: TeamsParams, closeHref: string): Promise<TeamsAside> {
  const nations = await getNations();
  const selected = nations.find((nation) => nation.id === params.team) ?? null;
  const nation = selected ?? nations[0] ?? null;

  return {
    detail: nation ? <NationPanel nation={nation} params={params} /> : null,
    open: selected !== null,
    closeHref,
  };
}

/** Header and tabs shared by the club and the nation aside. The close button comes from MasterDetail, so the header leaves room for it. */
function PanelShell({
  logo,
  title,
  subtitle,
  params,
  children,
}: {
  logo: ReactNode;
  title: string;
  subtitle?: string;
  params: TeamsParams;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col select-none">
      <header className="flex shrink-0 items-center gap-3 pr-9 pb-3">
        {logo}
        <div className="flex min-w-0 flex-col leading-tight">
          <h2 className="truncate text-base font-black tracking-wide text-fg uppercase">{title}</h2>
          {subtitle ? (
            <span className="truncate text-[10px] font-bold text-fg-faint uppercase">{subtitle}</span>
          ) : null}
        </div>
      </header>

      <TabNav
        variant="aside"
        label="Team details"
        active={params.panel}
        tabs={PANEL_TABS.map((tab) => ({
          id: tab.id,
          label: tab.label,
          href: buildTeamsHref(params, { panel: tab.id }),
        }))}
      />

      {children}
    </div>
  );
}

function ClubPanel({ club, params }: { club: ClubCardData; params: TeamsParams }) {
  return (
    <PanelShell
      logo={<TeamLogo color={club.color} icon={club.icon} className="size-10 rounded-xl text-xl sm:size-10 sm:text-xl" />}
      title={club.name}
      subtitle={club.region && club.city ? `${club.region} (${club.city})` : club.leagueLabel}
      params={params}
    >
      {params.panel === "info" ? <ClubInfoPanel club={club} /> : null}
      {params.panel === "riders" ? <ClubRidersPanel clubId={club.id} /> : null}
      {params.panel === "stats" ? <ClubStatsPanel clubId={club.id} params={params} /> : null}
      {params.panel === "history" ? <ClubHistoryPanel clubId={club.id} /> : null}
    </PanelShell>
  );
}

async function NationPanel({ nation, params }: { nation: NationCardData; params: TeamsParams }) {
  const entry = params.panel === "riders" ? null : await getTeamEntry(nation.id);

  return (
    <PanelShell
      logo={<TeamLogo color={nation.color} icon={nation.code} className="size-10 rounded-xl text-xl sm:size-10 sm:text-xl" />}
      title={nation.name}
      subtitle={nation.stadiumName}
      params={params}
    >
      {params.panel === "riders" ? <NationRidersPanel nation={nation} params={params} /> : null}
      {params.panel !== "riders" && !entry ? (
        <p className="pt-4 text-center text-sm font-semibold text-fg-faint">No data yet</p>
      ) : null}
      {entry && params.panel === "info" ? <InfoPanel team={entry} /> : null}
      {entry && params.panel === "stats" ? <StatsPanel team={entry} /> : null}
      {entry && params.panel === "history" ? <HistoryPanel team={entry} /> : null}
    </PanelShell>
  );
}