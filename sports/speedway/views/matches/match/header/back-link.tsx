import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { Match } from "@/sports/speedway/types/match";
import type { SportId } from "@/sports/types";
import { LATEST_HISTORY_SEASON } from "@/sports/speedway/data/history/seasons";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";

/** The competition page a match belongs to, told by its id. */
function backHref(sport: SportId, { id, matchday }: Match): string {
  // A match of a finished season goes back to the History of its league and season.
  const history = parseHistoryMatchId(id);
  if (history) {
    const season = history.season === LATEST_HISTORY_SEASON ? undefined : history.season;
    if (history.fixtureId.startsWith("cup-")) {
      const competition = history.fixtureId.startsWith("cup-supercup-") ? "supercup" : "cup";
      return competitionsHref({ sport, kind: "cup", competition, tab: "history", season });
    }
    if (history.fixtureId.startsWith("nation-")) {
      const competition = history.fixtureId.startsWith("nation-games-")
        ? "games"
        : history.fixtureId.startsWith("nation-junior-")
          ? "junior"
          : "league";
      return competitionsHref({ sport, kind: "nation", competition, tab: "history", season });
    }
    const [, zone, level] = /^(east|west)-(gold|silver)-/.exec(history.fixtureId) ?? [];
    const group = zone && level ? `${level}-${zone}` : undefined;
    return competitionsHref({ sport, kind: "league", group, tab: "history", season });
  }
  if (id.startsWith("nation-games-")) {
    const tab = id.startsWith("nation-games-group-") ? "groups" : "final";
    return competitionsHref({ sport, kind: "nation", competition: "games", tab });
  }
  if (id.startsWith("nation-")) {
    const competition = id.startsWith("nation-junior-") ? "junior" : "league";
    return competitionsHref({ sport, kind: "nation", competition, tab: "fixtures" });
  }
  if (id.startsWith("cup-")) {
    const competition = id.startsWith("cup-supercup-") ? "supercup" : "cup";
    return competitionsHref({ sport, kind: "cup", competition, tab: "fixtures" });
  }
  return competitionsHref({ sport, kind: "league", tab: "fixtures", matchday });
}

/**
 * Back to the competition of this match.
 * TODO: when matches are also opened from a rider's calendar, return to where the user came from.
 */
export function BackLink({ sport, match }: { sport: SportId; match: Match }) {
  return (
    <Link
      href={backHref(sport, match)}
      className="border-line bg-surface text-fg hover:bg-surface-hover flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold shadow-xs transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}
