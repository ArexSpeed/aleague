import { PersonName } from "@/components/table/row-lead";
import type { EventHeatView } from "@/sports/speedway/api/team-event-match";
import { HelmetBadge } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";

/**
 * One heat: title and winner's time in the header, the four tracks below. A start shows the helmet with
 * the shirt number, the nation code and the rider; a rider who is not known yet shows where he comes from.
 */
export function HeatCard({ heat }: { heat: EventHeatView }) {
  return (
    <li className="rounded-2xl border-2 border-transparent bg-surface p-3 shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
        <span className="flex items-center gap-2 text-sm font-black text-fg uppercase">
          <span className="size-2 rounded-full bg-brand" aria-hidden />
          {heat.title}
        </span>
        {heat.played ? (
          <span className="font-mono text-xs text-fg-muted">
            {heat.winnerTime !== null ? `${heat.winnerTime.toFixed(2)} s` : "set"}
          </span>
        ) : (
          <span className="text-xs font-semibold text-fg-faint">Not run yet</span>
        )}
      </div>

      <ul className="space-y-0.5 pt-1.5">
        {heat.starts.map((start) => (
          <li key={start.gate} className="flex items-center gap-2 rounded-lg px-1 py-1">
            <HelmetBadge helmet={start.helmet} number={start.number ?? "?"} />
            <span
              className="w-9 shrink-0 text-[11px] font-black tracking-wide text-fg-muted uppercase"
              title={start.code ?? undefined}
            >
              {start.code ?? "—"}
            </span>
            {start.riderId ? (
              <PersonName first={start.firstName} last={start.lastName} />
            ) : (
              <span className="min-w-0 truncate text-xs font-semibold text-fg-faint">
                {start.label}
              </span>
            )}
            {start.substitution ? (
              <span className="shrink-0 rounded bg-fg/5 px-1 text-[10px] font-black text-fg-muted uppercase">
                {start.substitution === "tactic" ? "Tac" : "Res"}
              </span>
            ) : null}
            {heat.played ? (
              <>
                <span className="ml-auto font-mono text-xs text-fg-muted">
                  {start.time !== null ? `${start.time.toFixed(2)} s` : ""}
                </span>
                <span className="w-9 shrink-0">
                  <RunChip run={{ points: start.points }} />
                </span>
              </>
            ) : null}
          </li>
        ))}
      </ul>
    </li>
  );
}