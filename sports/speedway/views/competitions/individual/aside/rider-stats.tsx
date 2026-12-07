import { StatCard } from "@/components/data/stat-card";
import { RiderPointsChart } from "./rider-points-chart";
import type { RiderPanelData } from "./types";

/** Panel tab "Stats": the classification in four tiles and the points of every tournament. */
export function RiderStats({ rider }: { rider: RiderPanelData }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1.5">
        <StatCard label="Pos" value={rider.place ?? "–"} />
        <StatCard label="Points" value={rider.total} tone="brand" />
        <StatCard label="Wins" value={rider.wins} />
        <StatCard label="Podiums" value={rider.podiums} />
      </div>
      <RiderPointsChart results={rider.results} max={rider.chartMax} />
    </div>
  );
}