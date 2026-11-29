import type { ReactNode } from "react";

import { LinkSelect } from "@/components/toggle/link-select";
import {
  buildTournamentHref,
  REGIO_GROUPS,
  TOURNAMENT_COMPETITIONS,
  type TournamentParams,
} from "./search-params";

const COMPETITION_LABELS = { pairs: "Pairs", fours: "Fours", regio: "Regio" } as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
      <span className="text-[10px] font-bold tracking-wider text-fg-faint uppercase">{label}</span>
      {children}
    </div>
  );
}

/** Detail pane of Tournaments: Competition selector (keeps the tab) and, for Regio, the group filter. Club panel comes later. */
export function TournamentsAside({ params }: { params: TournamentParams }) {
  return (
    <div className="flex flex-col select-none">
      <header className="shrink-0 pr-9 pb-3">
        <h2 className="text-base font-black tracking-wide text-fg uppercase sm:text-lg">
          {COMPETITION_LABELS[params.competition]}
        </h2>
        <span className="text-[10px] font-bold text-fg-faint uppercase">Tournaments</span>
      </header>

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

      <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
        Club panel: coming soon
      </div>
    </div>
  );
}