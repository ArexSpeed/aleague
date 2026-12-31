import { StatTile } from "@/components/data/stat-tile";
import type { RiderStatView } from "@/sports/speedway/api/rider-profile";
import { ordinal } from "@/sports/speedway/sim/individual/labels";
import { CompetitionHeading, EmptyPanel } from "./competition-heading";

/** Panel tab "Stats": one block per competition the rider has ridden in. */
export function RiderStats({ lines }: { lines: RiderStatView[] }) {
  if (lines.length === 0) return <EmptyPanel text="No heats ridden in this season yet." />;

  return (
    <div className="space-y-3">
      {lines.map((line) => (
        <section key={line.competition} className="border-line bg-surface rounded-2xl border p-2.5">
          {line.kind === "team" ? (
            <>
              <CompetitionHeading badge={line.badge} label={line.label} />
              <div className="grid grid-cols-6 gap-1.5">
                <StatTile label="M" title="Matches" value={line.matches} />
                <StatTile label="H" title="Heats" value={line.heats} />
                <StatTile label="B" title="Bonus" value={line.bonus} />
                <StatTile label="Pts" title="Points" value={line.points} />
                <StatTile label="AM" title="Average per match" value={line.avgMatch.toFixed(2)} />
                <StatTile label="AVH" title="Average per heat" value={line.avgHeat.toFixed(3)} />
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {(["1st", "2nd", "3rd", "4th"] as const).map((label, i) => (
                  <StatTile key={label} label={label} value={line.places[i]!} />
                ))}
              </div>
            </>
          ) : (
            <>
              <CompetitionHeading
                badge={line.badge}
                label={line.label}
                note={line.complete ? "Final" : "In progress"}
              />
              <div className="grid grid-cols-5 gap-1.5">
                <StatTile label="Pos" title="Place" value={ordinal(line.place)} />
                <StatTile label="Pts" title="Points" value={line.points} />
                <StatTile label="Rounds" value={line.tournaments} />
                <StatTile label="Wins" value={line.wins} />
                <StatTile label="Podiums" value={line.podiums} />
              </div>
            </>
          )}
        </section>
      ))}
    </div>
  );
}
