import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { historyHref, type HistoryParams } from "@/sports/speedway/views/history/search-params";
import type { SportId } from "@/sports/types";

/**
 * Back to the Fixtures of the cycle (nation and division) this tournament belongs to; a tournament of
 * a finished season goes back to the History of that cycle and season.
 */
export function BackLink({
  sport,
  tournament,
}: {
  sport: SportId;
  tournament: Pick<IndividualTournamentData, "country" | "division" | "season">;
}) {
  return (
    <Link
      href={
        tournament.season
          ? historyHref(sport, {
              kind: "individual",
              field: tournament.country as HistoryParams["field"],
              division: tournament.division,
              season: tournament.season,
            })
          : competitionsHref({
              sport,
              kind: "individual",
              country: tournament.country,
              division: tournament.division,
              tab: "fixtures",
            })
      }
      className="border-line bg-surface text-fg hover:bg-surface-hover flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold shadow-xs transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}
