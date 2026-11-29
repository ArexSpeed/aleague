import Link from "next/link";

import { StatTile } from "@/components/data/stat-tile";
import { cn } from "@/lib/utils";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { HELMETS, HelmetDot } from "../../match/shared/helmet";
import { RunChip } from "../../match/shared/run-chip";
import { gateLabel } from "../format";
import { heatHref, riderHref, type TournamentParams } from "../tournament-params";

/** Aside > Rider: the heats of one rider in this tournament and a switcher for the others. */
export function RiderPanel({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const standing =
    tournament.standings.find((row) => row.riderId === params.rider) ??
    (tournament.started ? tournament.standings[0] : undefined) ??
    tournament.standings.find((row) => row.startNumber === 1) ??
    tournament.standings[0];
  const rider = tournament.riders.find((item) => item.id === standing?.riderId);
  if (!standing || !rider) return null;

  const starts = tournament.heats.flatMap((heat) => {
    const start = heat.riders.find((item) => item.riderId === rider.id);
    return start ? [{ heat, start }] : [];
  });

  return (
    <div className="mt-3 space-y-3">
      <section className="rounded-2xl border border-line bg-surface p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-sm font-black text-brand">
            #{rider.startNumber}
          </span>
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-sm font-black text-fg uppercase">
              {rider.firstName} {rider.lastName}
            </span>
            <span className="truncate text-[11px] font-semibold text-fg-faint">
              {rider.age} y/o · {tournament.nation.name}
            </span>
          </div>
          {tournament.started ? (
            <span className="shrink-0 rounded-lg bg-brand px-2.5 py-1 text-sm font-black text-brand-foreground">
              {standing.total} pts
            </span>
          ) : null}
        </div>

        {tournament.started ? (
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            <StatTile label="Place" value={standing.place} title="Place in the tournament" />
            <StatTile label="Reg" value={standing.regular} title="Regular round points" />
            <StatTile label="Semi" value={standing.semifinal} title="Semi-final points (not counted)" />
            <StatTile label="Final" value={standing.final} title="Final points" />
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-5 gap-1.5">
            <StatTile label="S" title="Strength" value={rider.skills.strength} />
            <StatTile label="T" title="Technique" value={rider.skills.technique} />
            <StatTile label="F" title="Fighting" value={rider.skills.fighting} />
            <StatTile label="R" title="Reflex" value={rider.skills.reflex} />
            <StatTile label="C" title="Condition" value={rider.skills.condition} />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <h3 className="flex items-baseline justify-between text-[11px] font-black tracking-wider text-brand uppercase">
          Heats
          <span className="font-bold text-fg-faint normal-case">Helmet / gate</span>
        </h3>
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
        {tournament.regularDone && !tournament.heats.at(-1)?.played ? (
          <p className="pt-2 text-xs font-semibold text-fg-faint">
            Heats 21 and 22 appear here once the rider is in them.
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-3">
        <h3 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">Switch rider</h3>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {tournament.riders.map((item) => (
            <Link
              key={item.id}
              href={riderHref(params, item.id)}
              replace
              scroll={false}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                item.id === rider.id
                  ? "bg-brand text-brand-foreground"
                  : "bg-fg/5 text-fg-muted hover:text-fg",
              )}
            >
              #{item.startNumber} {item.lastName}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}