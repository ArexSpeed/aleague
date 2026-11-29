import Link from "next/link";

import { cn } from "@/lib/utils";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { HELMETS, HelmetDot } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { gateLabel } from "../format";
import { HeatSimControls } from "../sim/heat-sim-controls";
import { heatHref, riderHref, type TournamentParams } from "../tournament-params";

/** Aside > Heat: pick a heat (1-22, 21 = SF, 22 = F), see its result and who starts from which gate. */
export function HeatPanel({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const wanted = params.heat ?? tournament.nextHeat ?? 1;
  const heat =
    tournament.heats.find((item) => item.number === wanted) ?? tournament.heats[0]!;

  return (
    <div className="mt-3 space-y-3">
      <section>
        <h3 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">
          Select heat (1 – {tournament.heats.length})
        </h3>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {tournament.heats.map((item) => (
            <Link
              key={item.number}
              href={heatHref(params, item.number)}
              replace
              scroll={false}
              title={item.title}
              aria-current={item.number === heat.number ? "true" : undefined}
              className={cn(
                "grid h-9 place-items-center rounded-lg text-sm font-black transition-colors",
                item.number === heat.number
                  ? "bg-brand text-brand-foreground shadow-xs"
                  : "bg-fg/5 text-fg-muted hover:text-fg",
              )}
            >
              {item.short}
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <header className="flex items-center gap-3 border-b border-line pb-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-base font-black text-brand-foreground">
            {heat.short}
          </span>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="text-sm font-black text-fg uppercase">{heat.title}</span>
            <span className="text-xs text-fg-faint">
              {heat.played
                ? heat.winnerTime !== null
                  ? `Time: ${heat.winnerTime.toFixed(2)} s`
                  : "Result set by hand"
                : "Not run yet"}
            </span>
          </div>
        </header>

        <h3 className="pt-3 text-[11px] font-black tracking-wider text-brand uppercase">
          Starting gate lineup
        </h3>
        <ul className="space-y-1.5 pt-2">
          {heat.riders.map((start) => {
            const body = (
              <>
                <HelmetDot helmet={start.helmet} className="size-3.5" />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-sm font-black text-fg">
                    {start.riderId ? `${start.firstName} ${start.lastName}` : start.label}
                  </span>
                  <span className="truncate text-[11px] font-semibold text-fg-faint uppercase">
                    Gate {gateLabel(start.gate)} ({HELMETS[start.helmet].label})
                    {start.startNumber ? ` · No. ${start.startNumber}` : ""}
                    {start.riderId && start.label ? ` · ${start.label}` : ""}
                  </span>
                </span>
                <span className="w-9 shrink-0">
                  <RunChip run={{ points: start.points }} />
                </span>
              </>
            );
            return (
              <li key={start.gate}>
                {start.riderId ? (
                  <Link
                    href={riderHref(params, start.riderId)}
                    scroll={false}
                    className="flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2 transition-colors hover:bg-surface-hover"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <HeatSimControls tournament={tournament} heat={heat} />
    </div>
  );
}