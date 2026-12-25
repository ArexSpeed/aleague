import { Trophy } from "lucide-react";

import type { RiderSeasonHonours } from "@/sports/speedway/api/rider-profile";
import { cn } from "@/lib/utils";
import { EmptyPanel } from "./competition-heading";

const MEDALS = {
  1: { label: "Gold", dot: "bg-rank-gold" },
  2: { label: "Silver", dot: "bg-rank-silver" },
  3: { label: "Bronze", dot: "bg-rank-bronze" },
} as const;

/** Panel tab "Trophy": medals and round wins, season by season (all seasons at once). */
export function RiderTrophies({ seasons }: { seasons: RiderSeasonHonours[] }) {
  if (seasons.length === 0) return <EmptyPanel text="No trophies yet." />;

  return (
    <div className="space-y-4">
      {seasons.map((season) => (
        <section key={season.seasonId}>
          <h3 className="text-fg mb-1.5 flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
            <Trophy className="text-brand size-4" aria-hidden />
            {season.seasonLabel}
            {season.finished ? null : (
              <span className="text-fg-faint ml-auto text-[10px] normal-case">In progress</span>
            )}
          </h3>

          {season.medals.length === 0 && season.wins.length === 0 ? (
            <p className="text-fg-faint px-1 text-xs font-semibold">
              {season.finished
                ? "No trophies."
                : "Nothing yet. Team medals come at the end of the season."}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {season.medals.map((medal) => (
                <li
                  key={medal.id}
                  className="border-line bg-surface flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                >
                  <span
                    className={cn("size-2.5 shrink-0 rounded-full", MEDALS[medal.place].dot)}
                    aria-hidden
                  />
                  <span className="text-fg min-w-0 flex-1 truncate font-bold">{medal.label}</span>
                  <span className="text-fg-muted shrink-0 font-semibold">
                    {MEDALS[medal.place].label}
                  </span>
                </li>
              ))}
              {season.wins.map((win) => (
                <li
                  key={win.id}
                  className="bg-fg/5 flex items-center gap-2 rounded-xl px-3 py-2 text-xs"
                >
                  <span className="text-fg-muted min-w-0 flex-1 truncate font-semibold">
                    {win.label}
                  </span>
                  <span className="text-fg shrink-0 font-black">×{win.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
