import Link from "next/link";

import { matchHref } from "@/sports/speedway/api/match-links";
import type { Holder } from "@/sports/speedway/api/history/places";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import type { PastMatch } from "@/sports/speedway/sim/history/types";

/** "ABC 50:40 DEF", opens the match of the finished season. */
export function PastMatchLink({ match, teams }: { match: PastMatch; teams: Map<string, Holder> }) {
  const name = (id: string) => teams.get(id)?.name ?? id;
  return (
    <Link
      href={matchHref(historyMatchId(match.season, match.id))}
      className="hover:text-brand underline-offset-2 hover:underline"
    >
      {name(match.homeId)} {match.homeScore}:{match.awayScore} {name(match.awayId)}
    </Link>
  );
}
