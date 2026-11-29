import { cn } from "@/lib/utils";
import type { TournamentPathEntry, TournamentPathStatus } from "@/sports/speedway/api/tournaments";

const STATUS: Record<TournamentPathStatus, { label: string; className: string }> = {
  tbd: { label: "TBD", className: "bg-control text-fg-faint" },
  pending: { label: "Pending", className: "bg-chip text-chip-foreground" },
  advanced: { label: "Advanced", className: "bg-win/15 text-win" },
  eliminated: { label: "Eliminated", className: "bg-loss/15 text-loss" },
};

/** "Path in tournament": one row per round with the club's group, pot and result of the round. */
export function ClubPath({ path }: { path: TournamentPathEntry[] }) {
  if (path.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center py-12 text-sm font-semibold text-fg-faint">
        No path yet
      </div>
    );
  }

  return (
    <ol className="space-y-1.5 py-2">
      {path.map((entry) => {
        const status = STATUS[entry.status];
        return (
          <li
            key={entry.roundId}
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2 shadow-xs"
          >
            <div className="flex min-w-0 flex-col">
              <span className="text-[10px] font-extrabold tracking-wider text-fg-faint uppercase">
                {entry.roundLabel}
              </span>
              <span className="truncate text-xs font-bold text-fg">{entry.groupLabel ?? "To be drawn"}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {entry.slot !== null ? (
                <span className="text-[10px] font-bold text-fg-muted uppercase">Pot {entry.slot}</span>
              ) : null}
              <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-black uppercase", status.className)}>
                {status.label}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}