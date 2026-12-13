import Link from "next/link";

import { ColorDot, PositionBadge, RowName } from "@/components/table/row-lead";
import type { RegioMatchView } from "@/sports/speedway/api/regio";

type Props = {
  match: RegioMatchView;
  /** Link that opens the club in the aside. */
  hrefFor: (clubId: string) => string;
  matchHref: string;
};

/** One four-team match: the host and three guests, with a link to the match page. */
export function RegioMatchCard({ match, hrefFor, matchHref }: Props) {
  return (
    <div
      data-region="main"
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-3.5 shadow-xs"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-line pb-2">
        <span className="text-sm font-black tracking-tight text-fg uppercase">
          Group {match.group}
          <span className="ml-1.5 text-[11px] font-bold text-fg-muted">{match.regionName}</span>
        </span>
        <span className="rounded-md border border-line bg-control px-2 py-0.5 text-[10px] font-bold text-fg-muted uppercase">
          {match.roundLabel}
        </span>
      </div>

      <ol className="flex flex-col gap-1">
        {match.clubs.map((club) => (
          <li
            key={club.position}
            className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-xl px-1.5 py-1.5"
          >
            <PositionBadge
              value={club.place ?? club.number ?? "–"}
              className="bg-chip text-[11px] font-black text-chip-foreground"
            />

            <div className="flex min-w-0 items-center gap-2">
              {club.clubId ? (
                <>
                  <ColorDot color={club.color} />
                  <Link href={hrefFor(club.clubId)} scroll={false} className="min-w-0 flex-1">
                    <RowName primary={club.name} secondary={club.subName ?? club.short} />
                  </Link>
                </>
              ) : (
                <>
                  <span className="size-4.5 shrink-0 rounded-full border border-dashed border-line bg-control sm:size-5" />
                  <span className="truncate text-xs font-semibold text-fg-muted">{club.name}</span>
                </>
              )}
            </div>

             <span className="flex shrink-0 items-center gap-2">
              {club.position === 0 ? (
                <span
                  title="Host of the match"
                  className="rounded bg-brand/15 px-1 py-0.5 text-[10px] font-black text-brand uppercase"
                >
                  {club.points === undefined ? "Host" : "H"}
                </span>
              ) : null}
              {club.points !== undefined ? (
                <span title="Heat points" className="w-6 text-right text-sm font-black text-fg tabular-nums">
                  {club.points}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>

      {/* A final without finalists has no match page worth opening yet. */}
      {match.clubs.every((club) => club.clubId) ? (
        <Link href={matchHref} className="mt-2 text-xs font-bold text-brand hover:underline">
          Open match
        </Link>
      ) : null}
    </div>
  );
}