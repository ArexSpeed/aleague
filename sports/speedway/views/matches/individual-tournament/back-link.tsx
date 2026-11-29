import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import type { SportId } from "@/sports/types";

/** Back to the Fixtures of the cycle (nation and division) this tournament belongs to. */
export function BackLink({
  sport,
  tournament,
}: {
  sport: SportId;
  tournament: Pick<IndividualTournamentData, "country" | "division">;
}) {
  return (
    <Link
      href={competitionsHref({
        sport,
        kind: "individual",
        competition: "country",
        country: tournament.country,
        division: tournament.division,
        tab: "fixtures",
      })}
      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-bold text-fg shadow-xs transition-colors hover:bg-surface-hover"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}