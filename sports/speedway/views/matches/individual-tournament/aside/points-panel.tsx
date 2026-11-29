import Link from "next/link";

import { cn } from "@/lib/utils";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { riderHref, type TournamentParams } from "../tournament-params";

const MARK = { final: "F", semifinal: "SF" } as const;

/**
 * Aside > Points: the tournament table. Places 1-4 from the final, 5-6 the semi-final's losers,
 * the rest by the regular round. Points are regular round + final (the semi-final gives none).
 */
export function PointsPanel({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const { started, complete } = tournament;

  return (
    <div className="mt-3 space-y-3">
      <section className="rounded-2xl border border-line bg-surface p-3">
        <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
          <span className="text-sm font-black text-fg uppercase">Tournament table</span>
          <span className="text-[11px] font-semibold text-fg-faint">
            {!started ? "Not ridden yet" : complete ? "Final" : "Provisional"}
          </span>
        </header>

        <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_2rem_2rem_2.5rem_1.75rem] items-center gap-x-2 px-1 pt-2 text-[10px] font-black tracking-wider text-fg-faint uppercase">
          <span />
          <span>Rider</span>
          <span className="text-center" title="Regular round points">
            Reg
          </span>
          <span className="text-center" title="Final points">
            Fin
          </span>
          <span className="text-center" title="Tournament points">
            Pts
          </span>
          <span />
        </div>

        <ol>
          {tournament.standings.map((row) => {
            const mark = row.stage === "regular" ? null : MARK[row.stage];
            return (
              <li key={row.riderId}>
                <Link
                  href={riderHref(params, row.riderId)}
                  scroll={false}
                  className={cn(
                    "grid grid-cols-[1.5rem_minmax(0,1fr)_2rem_2rem_2.5rem_1.75rem] items-center gap-x-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-hover",
                    params.rider === row.riderId && "bg-surface-hover",
                  )}
                >
                  <span className="text-center text-xs font-black text-fg-muted">
                    {started ? row.place : "–"}
                  </span>
                  <span className="min-w-0 truncate text-xs font-black text-fg uppercase">
                    {row.lastName}{" "}
                    <span className="font-semibold text-fg-muted">{row.firstName.charAt(0)}.</span>
                  </span>
                  <span className="text-center text-xs font-semibold text-fg-muted">{row.regular}</span>
                  <span className="text-center text-xs font-semibold text-fg-muted">{row.final}</span>
                  <span className="rounded-md bg-brand px-1 py-0.5 text-center text-xs font-black text-brand-foreground">
                    {row.total}
                  </span>
                  {mark && started ? (
                    <span
                      title={row.stage === "final" ? "Rode the final" : "Dropped out in the semi-final"}
                      className="rounded bg-fg/10 px-1 py-0.5 text-center text-[9px] font-black text-fg-muted"
                    >
                      {mark}
                    </span>
                  ) : (
                    <span />
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}