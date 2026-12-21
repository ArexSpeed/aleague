import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { LATEST_HISTORY_SEASON } from "@/sports/speedway/data/history/seasons";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";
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
  const history = parseHistoryMatchId(match.id);
  const fixtureId = history?.fixtureId ?? match.id;
  const regio = parseRegioFixtureId(fixtureId);
  const tournament = parseTournamentFixtureId(fixtureId);
  // A match of a finished season goes back to the History of its tournament and season.
  const season = history && history.season !== LATEST_HISTORY_SEASON ? history.season : undefined;
  const href =
    history && !tournament && !regio
      ? competitionsHref({
          sport,
          kind: "nation",
          competition: match.competition,
          category: match.category === "junior" ? "junior" : undefined,
          tab: "history",
          season,
        })
      : history && (tournament || regio)
        ? competitionsHref({
            sport,
            kind: "tournaments",
            competition: tournament ? tournament.competition : "regio",
            group: regio ? String(regio.group) : undefined,
            tab: "history",
            season,
          })
        : tournament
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
      className="border-line bg-surface text-fg hover:bg-surface-hover flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold shadow-xs transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}
