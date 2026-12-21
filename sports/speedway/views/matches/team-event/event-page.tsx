import { notFound } from "next/navigation";

import { MasterDetail } from "@/components/layout/master-detail";
import { getHistoryEventMatch } from "@/sports/speedway/api/match-history-event";
import { getEventMatch } from "@/sports/speedway/api/team-event-match";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";
import type { MatchViewProps } from "@/sports/types";
import { buildEventHref, isAsideOpen, parseEventParams } from "./event-params";
import { EventView } from "./event-view";
import { EventAside } from "./aside/event-aside";

/**
 * Speedway > a multi-nation match (/speedway/matches/nation-pairs-final).
 * Master part = Info / Squads / Heats / Table tabs. The aside (Points / Rider / Heat) comes later.
 */
export async function EventPage({ sport, matchId, basePath, searchParams }: MatchViewProps) {
  const match = parseHistoryMatchId(matchId)
    ? await getHistoryEventMatch(matchId)
    : await getEventMatch(matchId);
  if (!match) notFound();

  const params = parseEventParams(await searchParams, basePath, sport, matchId);

  return (
    <MasterDetail
      scrollMaster={false}
      detailOpen={isAsideOpen(params)}
      closeHref={buildEventHref(params, { panel: undefined, rider: undefined, heat: undefined })}
      master={<EventView match={match} params={params} />}
      detail={<EventAside match={match} params={params} />}
    />
  );
}
