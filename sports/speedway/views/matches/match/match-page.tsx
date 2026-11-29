import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MasterDetail } from "@/components/layout/master-detail";
import { getMatch } from "@/sports/speedway/api/match";
import type { MatchViewProps } from "@/sports/types";
import { MatchAside } from "./aside/match-aside";
import { LineupProvider } from "./lineup/lineup-provider";
import { MatchView } from "./match-view";
import { buildMatchHref, isAsideOpen, parseMatchParams } from "./match-params";
import { parseIndividualFixtureId } from "@/sports/speedway/sim/individual/fixtures";
import { IndividualTournamentPage } from "../individual-tournament/tournament-page";

async function MatchContent({ sport, matchId, basePath, searchParams }: MatchViewProps) {
  // An individual tournament has no home and away: it has its own page (same route).
  if (parseIndividualFixtureId(matchId)) {
    return (
      <IndividualTournamentPage
        sport={sport}
        matchId={matchId}
        basePath={basePath}
        searchParams={searchParams}
      />
    );
  }
}

/**
 * Speedway > Match (/speedway/matches/<id>).
 * Master part = Info / Squads / Heats / Stats tabs. Detail part = match report aside.
 */
export function MatchPage(props: MatchViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <MatchContent {...props} />
    </Suspense>
  );
}

