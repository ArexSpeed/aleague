import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import { LATEST_HISTORY_SEASON } from "@/sports/speedway/data/history/seasons";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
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
      href={competitionsHref({
        sport,
        kind: "individual",
        country: tournament.country,
        division: tournament.division,
        ...(tournament.season
          ? {
              tab: "history",
              season: tournament.season === LATEST_HISTORY_SEASON ? undefined : tournament.season,
            }
          : { tab: "fixtures" }),
      })}
      className="border-line bg-surface text-fg hover:bg-surface-hover flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold shadow-xs transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}
