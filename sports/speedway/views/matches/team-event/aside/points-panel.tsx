import Link from "next/link";

import { ColorDot } from "@/components/table/row-lead";
import { cn } from "@/lib/utils";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { RunChip } from "../../match/shared/run-chip";
import { riderHref, type EventParams } from "../event-params";

const shortName = (r: { firstName: string; lastName: string }) =>
  r.firstName ? `${r.firstName.charAt(0)}.${r.lastName}` : r.lastName;

/** Aside > Points: every team/pair with its riders and the points of every start. */
export function PointsPanel({ match, params }: { match: EventMatchView; params: EventParams }) {
  if (!match.teams) {
    return (
      <p className="mt-6 text-center text-sm font-semibold text-fg-faint">
        The points appear when the match is known.
      </p>
    );
  }

  const started = match.heatsPlayed > 0;
  const standingOf = new Map(match.standings.map((row) => [row.team, row]));

  return (
    <div className="mt-3 space-y-3">
      {match.teams.map((team) => {
        const standing = standingOf.get(team.index);
        const teamPoints = standing?.points ?? 0;
        const isWinner = match.status === "finished" && standing?.position === 1;
        const teamRiders = match.riders.filter((r) => r.team === team.index);

        return (
          <section key={team.index} className="rounded-2xl border border-line bg-surface p-3">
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
                {started ? `${teamPoints} pts` : "–"}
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
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-fg/5 text-xs font-black text-fg-muted">
                      {rider.number}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-xs font-black text-fg uppercase">
                        {shortName(rider)}
                      </span>
                      {started && rider.runs.length > 0 ? (
                        <span className="flex flex-wrap gap-1">
                          {rider.runs.map((run) => (
                            <RunChip key={run.heat} run={run} compact />
                          ))}
                        </span>
                      ) : null}
                    </span>
                    {started && rider.runs.length > 0 ? (
                      <span className="shrink-0 rounded-lg bg-brand px-2.5 py-1 text-xs font-black text-brand-foreground">
                        {rider.points}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
