import Link from "next/link";

import { StatTile } from "@/components/data/stat-tile";
import { cn } from "@/lib/utils";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { HELMETS, HelmetDot } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { gateLabel } from "../../individual-tournament/format";
import { heatHref, riderHref, type EventParams } from "../event-params";

/** Aside > Rider: the heats of one rider in this match and a switcher for the others (grouped by team). */
export function RiderPanel({ match, params }: { match: EventMatchView; params: EventParams }) {
  const rider = match.riders.find((item) => item.riderId === params.rider) ?? match.riders[0];
  if (!match.teams || !rider) {
    return (
      <p className="mt-6 text-center text-sm font-semibold text-fg-faint">
        The riders appear when the match is known.
      </p>
    );
  }

  const team = match.teams[rider.team]!;
  const starts = match.heats.flatMap((heat) => {
    const start = heat.starts.find((item) => item.riderId === rider.riderId);
    return start ? [{ heat, start }] : [];
  });
  const started = match.heatsPlayed > 0;

  return (
    <div className="mt-3 space-y-3">
      <section className="rounded-2xl border border-line bg-surface p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-sm font-black text-brand">
            #{rider.number}
          </span>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-sm font-black text-fg uppercase">
              {rider.firstName} {rider.lastName}
            </span>
            <span className="truncate text-[11px] font-semibold text-fg-faint">
              {rider.age} y/o · {team.name}
              {rider.reserve ? " · Reserve" : ""}
            </span>
          </div>
          {started ? (
            <span className="shrink-0 rounded-lg bg-brand px-2.5 py-1 text-sm font-black text-brand-foreground">
              {rider.points} pts
            </span>
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-5 gap-1.5">
          <StatTile label="Pts" value={rider.points} title="Points in this match" />
          <StatTile label="Heats" value={rider.rides} title="Heats ridden" />
          <StatTile label="1st" value={rider.places[0]} title="Wins" />
          <StatTile label="2nd" value={rider.places[1]} title="Second places" />
          <StatTile label="3rd" value={rider.places[2]} title="Third places" />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <h3 className="flex items-baseline justify-between text-[11px] font-black tracking-wider text-brand uppercase">
          Heats
          <span className="font-bold text-fg-faint normal-case">Helmet / gate</span>
        </h3>
        {starts.length === 0 ? (
          <p className="pt-2 text-xs font-semibold text-fg-faint">No heats for this rider yet.</p>
        ) : (
          <ul className="divide-y divide-line pt-1">
            {starts.map(({ heat, start }) => (
              <li key={heat.number}>
                <Link
                  href={heatHref(params, heat.number)}
                  scroll={false}
                  className="flex items-center gap-2 py-2 text-sm transition-colors hover:text-brand"
                >
                  <HelmetDot helmet={start.helmet} />
                  <span className="font-black text-fg">{heat.title}</span>
                  <span className="text-xs text-fg-faint">
                    (Gate {gateLabel(start.gate)}, {HELMETS[start.helmet].label})
                  </span>
                  <span className="ml-auto w-9">
                    <RunChip run={{ points: start.points }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {match.heats.some((heat) => heat.nominated && !heat.played) ? (
          <p className="pt-2 text-xs font-semibold text-fg-faint">
            Nominated heats appear here once the rider is in them.
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <h3 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">Switch rider</h3>
        <div className="mt-1.5 space-y-2">
          {match.teams.map((item) => (
            <div key={item.index}>
              <p className="text-[10px] font-black tracking-wider text-fg-faint uppercase">
                {item.name} {match.matchFormat === "four-team" ? item.label : `P${item.label}`}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {match.riders
                  .filter((other) => other.team === item.index)
                  .map((other) => (
                    <Link
                      key={other.riderId}
                      href={riderHref(params, other.riderId)}
                      replace
                      scroll={false}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                        other.riderId === rider.riderId
                          ? "bg-brand text-brand-foreground"
                          : "bg-fg/5 text-fg-muted hover:text-fg",
                      )}
                    >
                      #{other.number} {other.lastName}
                    </Link>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
