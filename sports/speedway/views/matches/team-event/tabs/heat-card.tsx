import Link from "next/link";

import { PersonName } from "@/components/table/row-lead";
import { cn } from "@/lib/utils";
import type { EventHeatView } from "@/sports/speedway/api/team-event-match";
import { HelmetBadge } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { heatHref, riderHref, type EventParams } from "../event-params";

/**
 * One heat: title and winner's time in the header, the four tracks below. A start shows the helmet with
 * the shirt number, the nation code and the rider; a rider who is not known yet shows where he comes from.
 * The title opens the heat in the aside, a rider opens his panel.
 */
export function HeatCard({ heat, params }: { heat: EventHeatView; params: EventParams }) {
  const selected = params.panel === "heat" && params.heat === heat.number;

  return (
    <li
      className={cn(
        "rounded-2xl border-2 bg-surface p-3 shadow-xs",
        selected ? "border-brand" : "border-transparent",
      )}
    >
      <Link
        href={heatHref(params, heat.number)}
        scroll={false}
        className="group flex items-center justify-between gap-2 border-b border-line pb-2"
      >
        <span className="flex items-center gap-2 text-sm font-black text-fg uppercase transition-colors group-hover:text-brand">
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
      </Link>

      <ul className="space-y-0.5 pt-1.5">
        {heat.starts.map((start) => {
          const row = (
            <>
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
            </>
          );
          const rowClass = "flex items-center gap-2 rounded-lg px-1 py-1";
          return (
            <li key={start.gate}>
              {start.riderId ? (
                <Link
                  href={riderHref(params, start.riderId)}
                  scroll={false}
                  className={cn(
                    rowClass,
                    "transition-colors hover:bg-surface-hover",
                    params.panel === "rider" && params.rider === start.riderId && "bg-surface-hover",
                  )}
                >
                  {row}
                </Link>
              ) : (
                <div className={rowClass}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}
