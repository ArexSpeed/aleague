import Link from "next/link";

import { cn } from "@/lib/utils";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { riderHref, type EventParams } from "../event-params";

/** Aside > Stats: the teams by points, then every rider of the match by points. */
export function StatsPanel({ match, params }: { match: EventMatchView; params: EventParams }) {
  if (!match.teams) {
    return (
      <p className="mt-6 text-center text-sm font-semibold text-fg-faint">
        The stats appear when the match is known.
      </p>
    );
  }

  const started = match.heatsPlayed > 0;
  const teamOf = new Map(match.teams.map((team) => [team.index, team]));
  const standings = started
    ? match.standings
    : match.teams.map((team) => ({ team: team.index, position: 0, points: 0 }));
  const riders = [...match.riders].sort(
    (a, b) => b.points - a.points || a.team - b.team || a.slot - b.slot,
  );

  return (
    <div className="mt-3 space-y-3">
      <section className="rounded-2xl border border-line bg-surface p-3">
        <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
          <span className="text-sm font-black text-fg uppercase">Teams</span>
          <span className="text-[11px] font-semibold text-fg-faint">
            {!started ? "Not ridden yet" : match.status === "finished" ? "Final" : "Provisional"}
          </span>
        </header>
        <ol className="pt-1">
          {standings.map((row, i) => {
            const team = teamOf.get(row.team)!;
            return (
              <li
                key={team.index}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-2 px-1 py-1.5"
              >
                <span className="text-center text-xs font-black text-fg-muted">
                  {started ? row.position : i + 1}
                </span>
                <span className="min-w-0 truncate text-xs font-black text-fg uppercase">
                  {team.name}{" "}
                  <span className="font-semibold text-fg-muted">
                    {match.matchFormat !== "pairs-8" ? team.label : `P${team.label}`}
                  </span>
                </span>
                <span className="rounded-md bg-brand px-1 py-0.5 text-center text-xs font-black text-brand-foreground">
                  {row.points}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <header className="border-b border-line pb-2">
          <span className="text-sm font-black text-fg uppercase">Riders</span>
        </header>
        <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem_2rem_2.5rem] items-center gap-x-2 px-1 pt-2 text-[10px] font-black tracking-wider text-fg-faint uppercase">
          <span />
          <span>Rider</span>
          <span className="text-center">{match.tag.startsWith("tournaments-") ? "Club" : "Nat"}</span>
          <span className="text-center" title="Heats ridden">
            Hts
          </span>
          <span className="text-center">Pts</span>
        </div>
        <ol>
          {riders.map((rider, i) => (
            <li key={rider.riderId}>
              <Link
                href={riderHref(params, rider.riderId)}
                scroll={false}
                className={cn(
                  "grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem_2rem_2.5rem] items-center gap-x-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-hover",
                  params.rider === rider.riderId && "bg-surface-hover",
                )}
              >
                <span className="text-center text-xs font-black text-fg-muted">
                  {started ? i + 1 : "–"}
                </span>
                <span className="min-w-0 truncate text-xs font-black text-fg uppercase">
                  {rider.lastName}{" "}
                  <span className="font-semibold text-fg-muted">{rider.firstName.charAt(0)}.</span>
                </span>
                <span className="text-center text-[11px] font-black text-fg-muted uppercase">
                  {rider.code}
                </span>
                <span className="text-center text-xs font-semibold text-fg-muted">{rider.rides}</span>
                <span className="rounded-md bg-fg/5 px-1 py-0.5 text-center text-xs font-black text-fg">
                  {rider.points}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
