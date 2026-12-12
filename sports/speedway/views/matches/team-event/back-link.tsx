import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { competitionsHref } from "@/lib/paths";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import type { SportId } from "@/sports/types";

/** Back to the Fixtures of the competition (4Teams or Pairs, seniors or juniors) this match belongs to. */
export function BackLink({
  sport,
  match,
}: {
  sport: SportId;
  match: Pick<EventMatchView, "competition" | "category">;
}) {
  return (
    <Link
      href={competitionsHref({
        sport,
        kind: "nation",
        competition: match.competition,
        category: match.category === "junior" ? "junior" : undefined,
        tab: "fixtures",
      })}
      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-bold text-fg shadow-xs transition-colors hover:bg-surface-hover"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Link>
  );
}