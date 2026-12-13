import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MasterDetail } from "@/components/layout/master-detail";
import { getMatch } from "@/sports/speedway/api/match";
import { parseIndividualFixtureId } from "@/sports/speedway/sim/individual/fixtures";
import { parseGrandPrixId } from "@/sports/speedway/sim/grand-prix/ids";
import { parseRegioFixtureId } from "@/sports/speedway/sim/regio/fixtures";
import { parseTournamentFixtureId } from "@/sports/speedway/sim/tournament/ids";
import { matchCapabilities } from "@/sports/speedway/sim/match-capabilities";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import type { MatchViewProps } from "@/sports/types";
import { IndividualTournamentPage } from "../individual-tournament/tournament-page";
import { MatchAside } from "./aside/match-aside";
import { LineupProvider } from "./lineup/lineup-provider";
import { buildMatchHref, isAsideOpen, parseMatchParams } from "./match-params";
import { MatchView } from "./match-view";
import { teamEventTagOf } from "@/sports/speedway/sim/team-event/ids";
import { EventPage } from "../team-event/event-page";

async function MatchContent({ sport, matchId, basePath, searchParams }: MatchViewProps) {
  // An individual tournament has no home and away: it has its own page (same route).
  if (parseIndividualFixtureId(matchId) || parseGrandPrixId(matchId)) {
    return (
      <IndividualTournamentPage
        sport={sport}
        matchId={matchId}
        basePath={basePath}
        searchParams={searchParams}
      />
    );
  }
  // A match of more than two teams (Nation Fours and Pairs, club Regio) has its own page too.
  if (
    teamEventTagOf(matchId) ||
    parseRegioFixtureId(matchId) ||
    parseTournamentFixtureId(matchId)
  ) {
    return (
      <EventPage sport={sport} matchId={matchId} basePath={basePath} searchParams={searchParams} />
    );
  }
  const match = await getMatch(matchId);
  if (!match) notFound();

  const params = parseMatchParams(await searchParams, basePath, sport, matchId);

  return (
    <LineupProvider
      matchId={match.id}
      teams={{
        home: { name: match.home.name, subName: match.home.subName },
        away: { name: match.away.name, subName: match.away.subName },
      }}
      roster={match.roster}
      rules={match.rules}
      canEditRatings={isSimEnabled() && matchCapabilities(match.id).editLineup}
    >
      <MasterDetail
        scrollMaster={false}
        detailOpen={isAsideOpen(params)}
        closeHref={buildMatchHref(params, { panel: undefined, rider: undefined, heat: undefined })}
        master={<MatchView match={match} params={params} sport={sport} />}
        detail={<MatchAside match={match} params={params} />}
      />
    </LineupProvider>
  );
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