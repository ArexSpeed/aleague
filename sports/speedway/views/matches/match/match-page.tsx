import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MasterDetail } from "@/components/layout/master-detail";
import { getMatch } from "@/sports/speedway/api/match";
import { currentFixtureId } from "@/sports/speedway/api/match-links";
import { getHistoryMatch } from "@/sports/speedway/api/match-history";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";
import { parseIndividualFixtureId } from "@/sports/speedway/sim/individual/fixtures";
import { parseGrandPrixId } from "@/sports/speedway/sim/grand-prix/ids";
import { parseRegioFixtureId } from "@/sports/speedway/sim/regio/fixtures";
import { parseTournamentFixtureId } from "@/sports/speedway/sim/tournament/ids";
import { matchCapabilities } from "@/sports/speedway/sim/match-capabilities";
import { canEditSeason, canSimulate } from "@/sports/speedway/sim/sim-access";
import { getSchedule } from "@/sports/speedway/api/fixtures";
import { LiveBar } from "@/sports/speedway/views/live/live-bar";
import type { MatchViewProps } from "@/sports/types";
import { SimAccessProvider } from "@/sports/speedway/views/sim/sim-access";
import { IndividualTournamentPage } from "../individual-tournament/tournament-page";
import { MatchAside } from "./aside/match-aside";
import { LineupProvider } from "./lineup/lineup-provider";
import { buildMatchHref, isAsideOpen, parseMatchParams } from "./match-params";
import { MatchView } from "./match-view";
import { teamEventTagOf } from "@/sports/speedway/sim/team-event/ids";
import { EventPage } from "../team-event/event-page";

async function MatchContent({ sport, matchId: pageId, basePath, searchParams }: MatchViewProps) {
  // The URL has `s<season>-` in front; inside the app a current-season match keeps its bare fixture id.
  // `basePath` keeps the id from the URL, so tabs and filters stay on the same address.
  const matchId = currentFixtureId(pageId);
  const isHistory = parseHistoryMatchId(matchId) !== null;
  const baseId = parseHistoryMatchId(matchId)?.fixtureId ?? matchId;
  // An individual tournament has no home and away: it has its own page (same route), also for a finished season.
  if (parseIndividualFixtureId(baseId) || parseGrandPrixId(baseId)) {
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
  // The same page shows such a match of a finished season (History), read only.
  const eventId = baseId;
  if (
    teamEventTagOf(eventId) ||
    parseRegioFixtureId(eventId) ||
    parseTournamentFixtureId(eventId)
  ) {
    return (
      <EventPage sport={sport} matchId={matchId} basePath={basePath} searchParams={searchParams} />
    );
  }
  const match = isHistory ? await getHistoryMatch(matchId) : await getMatch(matchId);
  if (!match) notFound();

  const params = parseMatchParams(await searchParams, basePath, sport, matchId);
  const simAllowed = await canSimulate();
  const entry = isHistory ? undefined : (await getSchedule()).get(match.id);
  const auto = entry?.mode === "auto";
  const played = match.heats.filter((h) => h.homePoints !== null).length;
  const liveBar =
    entry && auto && played < match.heats.length ? (
      <LiveBar
        matchId={match.id}
        heats={played}
        startsAt={entry.startsAt}
        nextHeatAt={entry.nextHeatAt}
        coach={(await canEditSeason()) ? { home: entry.coachHome, away: entry.coachAway } : null}
      />
    ) : null;

  return (
    <SimAccessProvider canSimulate={simAllowed}>
      <LineupProvider
        matchId={match.id}
        teams={{
          home: { name: match.home.name, subName: match.home.subName },
          away: { name: match.away.name, subName: match.away.subName },
        }}
        roster={match.roster}
        rules={match.rules}
        canEditRatings={simAllowed && matchCapabilities(match.id).editLineup}
        auto={auto}
      >
        <MasterDetail
          scrollMaster={false}
          detailOpen={isAsideOpen(params)}
          closeHref={buildMatchHref(params, {
            panel: undefined,
            rider: undefined,
            heat: undefined,
          })}
          master={<MatchView match={match} params={params} sport={sport} liveBar={liveBar} />}
          detail={<MatchAside match={match} params={params} />}
        />
      </LineupProvider>
    </SimAccessProvider>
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
