import Link from "next/link";
import { BarChart3, Timer, Zap } from "lucide-react";

import { Widget } from "@/components/data/widget";
import { ColorDot } from "@/components/table/row-lead";
import { cn } from "@/lib/utils";
import { eventFastestHeat, type EventMatchView } from "@/sports/speedway/sim/team-event/view";
import { riderHref, type EventParams } from "../../event-params";

const shortName = (r: { firstName: string; lastName: string }) =>
  r.firstName ? `${r.firstName.charAt(0)}. ${r.lastName}` : r.lastName;

/** "General stats": fastest heat and a points line for every rider who started. */
export function EventStatsSummary({
  match,
  params,
}: {
  match: EventMatchView;
  params: EventParams;
}) {
  if (!match.teams || match.heatsPlayed === 0) return null;

  const fastest = eventFastestHeat(match);
  const standingOf = new Map(match.standings.map((row) => [row.team, row]));

  return (
    <Widget icon={BarChart3} title="General stats" hint="Match report">
      {fastest ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/10 p-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-brand-foreground">
              <Zap className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="text-[10px] font-bold tracking-wider text-fg-faint uppercase">
                Fastest heat
              </p>
              <p className="truncate text-sm font-extrabold text-fg">
                Heat {fastest.heat} · <span className="text-brand">{shortName(fastest.winner)}</span>
              </p>
            </div>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm font-black text-fg">
            <Timer className="size-4 text-fg-faint" aria-hidden />
            {fastest.time.toFixed(2)} s
          </span>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        {match.teams.map((team) => {
          const standing = standingOf.get(team.index);
          const teamPoints = standing?.points ?? 0;
          const isWinner = match.status === "finished" && standing?.position === 1;
          const teamRiders = match.riders.filter(
            (r) => r.team === team.index && r.runs.length > 0,
          );

          return (
            <section key={team.index} className="rounded-xl border border-line p-3">
              <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
                <span className="flex min-w-0 items-center gap-2 text-sm font-black text-fg uppercase">
                  <ColorDot color={team.color} />
                  <span className="truncate">{team.name}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded-lg px-2.5 py-1 text-xs font-black",
                    isWinner ? "bg-brand text-brand-foreground" : "bg-fg/10 text-fg",
                  )}
                >
                  {teamPoints} pts
                </span>
              </header>
              <ul className="pt-1">
                {teamRiders.map((rider) => (
                  <li key={rider.riderId}>
                    <Link
                      href={riderHref(params, rider.riderId)}
                      scroll={false}
                      className="flex items-center gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-hover"
                    >
                      <span className="w-6 shrink-0 text-xs font-bold text-fg-faint">
                        {rider.number}.
                      </span>
                      <span className="truncate text-sm font-black text-fg">
                        {shortName(rider)}
                      </span>
                      <span className="truncate text-xs text-fg-faint">
                        ({rider.runs.map((r) => r.points).join(",")})
                      </span>
                      <span className="ml-auto text-sm font-black text-fg">{rider.points}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Widget>
  );
}
