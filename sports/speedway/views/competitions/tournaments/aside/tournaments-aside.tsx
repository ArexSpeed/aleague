import type { ReactNode } from "react";

import { TabNav } from "@/components/tabs/tab-nav";
import { LinkSelect } from "@/components/toggle/link-select";
import { getTournamentsClubPanel } from "@/sports/speedway/api/tournaments";
import { speedwayConfig } from "@/sports/speedway/config";
import { ClubHeader } from "../../shared/aside/club-header";
import { TeamRiders } from "../../shared/aside/team/team-riders";
import {
  buildTournamentHref,
  REGIO_GROUPS,
  TOURNAMENT_COMPETITIONS,
  TOURNAMENT_PANELS,
  type TournamentPanel,
  type TournamentParams,
} from "../search-params";
import { ClubPath } from "./club-path";

const COMPETITION_LABELS = { pairs: "Pairs", fours: "Fours", regio: "Regio" } as const;

const PANEL_LABELS: Record<TournamentPanel, string> = {
  path: "Path",
  riders: speedwayConfig.labels.participants,
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
      <span className="text-[10px] font-bold tracking-wider text-fg-faint uppercase">{label}</span>
      {children}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
      {children}
    </div>
  );
}

/** Detail pane of Tournaments: Competition selector (keeps tab and club) and, once a club is picked, its panel. */
export async function TournamentsAside({ params }: { params: TournamentParams }) {
  const panel = params.team
    ? await getTournamentsClubPanel(params.competition, params.team, params.panel, params.preview)
    : null;

  return (
    <div className="flex flex-col select-none">
      {panel ? (
        <ClubHeader
          name={panel.club.name}
          short={panel.club.short}
          color={panel.club.color}
          icon={panel.club.icon}
        />
      ) : (
        <header className="shrink-0 pr-9 pb-3">
          <h2 className="text-base font-black tracking-wide text-fg uppercase sm:text-lg">
            {COMPETITION_LABELS[params.competition]}
          </h2>
          <span className="text-[10px] font-bold text-fg-faint uppercase">Tournaments</span>
        </header>
      )}

      <Row label="Competition">
        <LinkSelect
          label="Competition"
          value={params.competition}
          options={TOURNAMENT_COMPETITIONS.map((id) => ({
            value: id,
            label: COMPETITION_LABELS[id],
            href: buildTournamentHref(params, { competition: id, round: "r1", preview: false, group: "all" }),
          }))}
        />
      </Row>

      {params.competition === "regio" ? (
        <Row label="Group">
          <LinkSelect
            label="Group"
            value={params.group}
            options={REGIO_GROUPS.map((id) => ({
              value: id,
              label: id === "all" ? "All" : `Group ${id}`,
              href: buildTournamentHref(params, { group: id }),
            }))}
          />
        </Row>
      ) : null}

      {panel ? (
        <>
          <TabNav
            variant="aside"
            label="Club details"
            active={params.panel}
            tabs={TOURNAMENT_PANELS.map((id) => ({
              id,
              label: PANEL_LABELS[id],
              href: buildTournamentHref(params, { panel: id }),
            }))}
          />
          {params.panel === "path" ? <ClubPath path={panel.path} /> : null}
          {params.panel === "riders" ? (
            panel.riders.length === 0 ? (
              <Empty>No rider stats yet</Empty>
            ) : (
              <TeamRiders riders={panel.riders} venue="all" />
            )
          ) : null}
        </>
      ) : (
        <Empty>Select a club</Empty>
      )}
    </div>
  );
}