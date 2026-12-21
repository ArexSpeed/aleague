import { notFound } from "next/navigation";

import { MasterDetail } from "@/components/layout/master-detail";
import { getIndividualTournament } from "@/sports/speedway/api/individual";
import { getGrandPrixTournament } from "@/sports/speedway/api/grand-prix";
import { getHistoryIndividualTournament } from "@/sports/speedway/api/individual-history";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";
import type { MatchViewProps } from "@/sports/types";
import { TournamentAside } from "./aside/tournament-aside";
import { TournamentView } from "./tournament-view";
import { buildTournamentHref, isAsideOpen, parseTournamentParams } from "./tournament-params";

/**
 * Speedway > an individual tournament (/speedway/matches/individual-country-ark-junior-t1).
 * Master part = Info / Riders / Heats / Stats tabs. Detail part = tournament aside.
 */
export async function IndividualTournamentPage({
  sport,
  matchId,
  basePath,
  searchParams,
}: MatchViewProps) {
  const tournament = parseHistoryMatchId(matchId)
    ? await getHistoryIndividualTournament(matchId)
    : ((await getGrandPrixTournament(matchId)) ?? (await getIndividualTournament(matchId)));
  if (!tournament) notFound();

  const params = parseTournamentParams(await searchParams, basePath, sport, matchId);

  return (
    <MasterDetail
      scrollMaster={false}
      detailOpen={isAsideOpen(params)}
      closeHref={buildTournamentHref(params, {
        panel: undefined,
        rider: undefined,
        heat: undefined,
      })}
      master={<TournamentView tournament={tournament} params={params} />}
      detail={<TournamentAside tournament={tournament} params={params} />}
    />
  );
}
