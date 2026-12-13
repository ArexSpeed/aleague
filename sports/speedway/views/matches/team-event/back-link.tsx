import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { parseRegioFixtureId } from "@/sports/speedway/sim/regio/fixtures";
import { parseTournamentFixtureId } from "@/sports/speedway/sim/tournament/ids";
import type { SportId } from "@/sports/types";

/** Back to the Fixtures of the competition (4Teams, Pairs or Regio) this match belongs to. */
export function BackLink({
  sport,
  match,
}: {
  sport: SportId;
  match: Pick<EventMatchView, "id" | "competition" | "category">;
}) {
  const regio = parseRegioFixtureId(match.id);
  const tournament = parseTournamentFixtureId(match.id);
  const href = tournament
    ? competitionsHref({
        sport,
        kind: "tournaments",
        competition: tournament.competition,
        round: tournament.round,
        tab: "fixtures",
      })
    : regio
    ? competitionsHref({
        sport,
        kind: "tournaments",
        competition: "regio",
        round: regio.round,
        group: String(regio.group),
        tab: "fixtures",
      })
    : competitionsHref({
        sport,
        kind: "nation",
        competition: match.competition,
        category: match.category === "junior" ? "junior" : undefined,
        tab: "fixtures",
      });

  return (
    <Link
      href={href}
      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-bold text-fg shadow-xs transition-colors hover:bg-surface-hover"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}