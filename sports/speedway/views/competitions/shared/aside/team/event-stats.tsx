import { StatCard } from "@/components/data/stat-card";
import type { NationEventStats } from "@/sports/speedway/sim/team-event/stats";

/** Panel tab "Stats" of a nation in 4Teams or Pairs: place, events, points, heats and places of its riders. */
export function EventStats({ stats }: { stats: NationEventStats }) {
  return (
    <section className="mb-3.5 shrink-0">
      <h3 className="text-fg mb-2 block text-xs font-bold tracking-wide uppercase">Stats</h3>

      <div className="mb-1.5 grid grid-cols-4 gap-1.5">
        <StatCard label="Pos" value={stats.place} />
        <StatCard label="Events" value={stats.events} />
        <StatCard label="Points" value={stats.points} tone="brand" />
        <StatCard label="Heats" value={stats.heats} />
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <StatCard label="1st" value={stats.places[0]} tone="positive" />
        <StatCard label="2nd" value={stats.places[1]} />
        <StatCard label="3rd" value={stats.places[2]} />
      </div>
    </section>
  );
}
