import Link from "next/link";

import { PersonName } from "@/components/table/row-lead";
import { cn } from "@/lib/utils";
import type { TournamentHeatView } from "@/sports/speedway/api/individual";
import { byGate } from "../../match/match-stats";
import { HelmetBadge } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { heatHref, riderHref, type TournamentParams } from "../tournament-params";

/**
 * One heat: label and winner's time in the header, the four riders by gate below. A heat that is
 * not ridden shows who starts, or where the rider comes from ("3rd after heat 20").
 */
export function HeatCard({ heat, params }: { heat: TournamentHeatView; params: TournamentParams }) {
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
        {byGate(heat.riders).map((start) => {
          const row = (
            <>
              <HelmetBadge helmet={start.helmet} number={start.startNumber ?? "?"} />
              {start.riderId ? (
                <PersonName first={start.firstName} last={start.lastName} />
              ) : (
                <span className="min-w-0 truncate text-xs font-extrabold text-fg-muted uppercase">
                  {start.label}
                </span>
              )}
              {heat.played ? (
                <>
                  <span className="ml-auto font-mono text-xs text-fg-muted">
                    {start.time !== null ? `${start.time.toFixed(2)} s` : ""}
                  </span>
                  <span className="w-9 shrink-0">
                    <RunChip run={{ points: start.points }} />
                  </span>
                </>
              ) : (
                <span className="ml-auto truncate text-[10px] font-semibold text-fg-faint">
                  {start.riderId ? start.label : ""}
                </span>
              )}
            </>
          );

          return (
            <li key={start.gate}>
              {start.riderId ? (
                <Link
                  href={riderHref(params, start.riderId)}
                  scroll={false}
                  className="group flex items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-surface-hover"
                >
                  {row}
                </Link>
              ) : (
                <div className="flex items-center gap-2 rounded-lg px-1 py-1">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}