import Link from "next/link";

import { cn } from "@/lib/utils";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { HELMETS, HelmetDot } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { gateLabel } from "../../individual-tournament/format";
import { heatHref, riderHref, type EventParams } from "../event-params";
import { setTeamEventSubstitutionAction } from "@/sports/speedway/sim/team-event/actions";
import { GateSubstitution } from "./gate-substitution";

/** Aside > Heat: pick a heat, see its result and who starts from which gate. */
export function HeatPanel({ match, params }: { match: EventMatchView; params: EventParams }) {
  if (!match.teams) {
    return (
      <p className="mt-6 text-center text-sm font-semibold text-fg-faint">
        The heats are known when the earlier matches are ridden.
      </p>
    );
  }

  const wanted = params.heat ?? match.nextHeat ?? 1;
  const heat = match.heats.find((item) => item.number === wanted) ?? match.heats[0]!;

  return (
    <div className="mt-3 space-y-3">
      <section>
        <h3 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">
          Select heat (1 – {match.heats.length})
        </h3>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {match.heats.map((item) => (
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
              {item.number}
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <header className="flex items-center gap-3 border-b border-line pb-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-base font-black text-brand-foreground">
            {heat.number}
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
          {heat.starts.map((start) => {
            const change = heat.change?.find((item) => item.gate === start.gate);
            const body = (
              <>
                <HelmetDot helmet={start.helmet} className="size-3.5" />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-sm font-black text-fg">
                    {start.riderId ? `${start.firstName} ${start.lastName}` : start.label}
                  </span>
                  <span className="truncate text-[11px] font-semibold text-fg-faint uppercase">
                    Gate {gateLabel(start.gate)} ({HELMETS[start.helmet].label})
                    {start.code ? ` · ${start.code}` : ""}
                    {start.number !== null ? ` · No. ${start.number}` : ""}
                    {start.substitution
                      ? ` · ${start.substitution === "tactic" ? "Tactic" : "Reserve"}`
                      : ""}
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
                {change ? (
                  <GateSubstitution
                    matchId={match.id}
                    heat={heat.number}
                    change={change}
                    action={setTeamEventSubstitutionAction}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
