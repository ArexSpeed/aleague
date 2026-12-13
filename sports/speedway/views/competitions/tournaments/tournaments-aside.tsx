import type { ReactNode } from "react";

import { getTournamentsDefaultClubId } from "@/sports/speedway/api/tournaments";
import { TeamPanel } from "@/sports/speedway/views/competitions/shared/aside/team-panel";
import { buildTournamentHref, type TournamentParams } from "./search-params";

export type TournamentsAside = { detail: ReactNode | null; open: boolean; closeHref: string };

/** The same club panel as in the league and the cup. Always has a club on lg+ (the top seed when nothing is selected); the mobile drawer opens only for ?team=. */
export async function getTournamentsAside(params: TournamentParams): Promise<TournamentsAside> {
  const clubId = params.team ?? (await getTournamentsDefaultClubId());
  return {
    detail: clubId ? (
      <TeamPanel
        clubId={clubId}
        source={params.source}
        competition={params.competition}
        panel={params.panel}
        venue="all"
        hrefFor={(patch) => buildTournamentHref(params, patch)}
      />
    ) : null,
    open: Boolean(params.team),
    closeHref: buildTournamentHref(params, { team: undefined, panel: "stats" }),
  };
}