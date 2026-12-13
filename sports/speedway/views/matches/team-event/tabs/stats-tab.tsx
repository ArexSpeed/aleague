import { TeamLogo } from "@/components/data/team-logo";
import { cn } from "@/lib/utils";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";

/**
 * Stats tab: the teams of this match, best first. In a Fours semifinal the first two go to the final.
 * Pairs: one classification of all eight nations (places and points of the 28 + 2 heats).
 */
export function StatsTab({ match }: { match: EventMatchView }) {
  if (!match.teams) {
    return (
      <p className="p-4 text-center text-sm font-semibold text-fg-faint">
        The table appears when the earlier matches are ridden.
      </p>
    );
  }

  const started = match.heatsPlayed > 0;
  const teamOf = new Map(match.teams.map((team) => [team.index, team]));
  const rows = started
    ? match.standings
    : match.teams.map((team, i) => ({
        team: team.index,
        position: i + 1,
        points: 0,
        rides: 0,
        places: [0, 0, 0] as [number, number, number],
      }));
  const unit = match.matchFormat.startsWith("pairs") ? "Pair" : "Team";

  return (
    <div className="space-y-3 pt-3 pb-3">
      <section className="rounded-2xl border border-line bg-surface p-4">
        <header className="flex items-center justify-between gap-2 border-b border-line pb-2">
          <h2 className="text-sm font-black text-fg uppercase">{match.label}</h2>
          <span className="text-[11px] font-semibold text-fg-faint">
            {!started ? "Not ridden yet" : match.status === "finished" ? "Final" : "Provisional"}
            {match.advancing ? ` · Top ${match.advancing} advance` : ""}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[360px] text-sm">
            <thead>
              <tr className="text-left text-[11px] font-black tracking-wider text-fg-faint uppercase">
                <th className="w-8 py-1.5">Pos</th>
                <th className="py-1.5">{match.tag.startsWith("tournaments-") ? "Club" : "Nation"}</th>
                <th className="w-12 py-1.5 text-right">Pts</th>
                <th className="w-10 py-1.5 text-right">1st</th>
                <th className="w-10 py-1.5 text-right">2nd</th>
                <th className="w-10 py-1.5 text-right">3rd</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const team = teamOf.get(row.team)!;
                const advances = started && match.advancing > 0 && row.position <= match.advancing;
                return (
                  <tr key={team.index} className="border-t border-line">
                    <td className="py-2 font-black text-fg-muted">{row.position}</td>
                    <td className="py-2">
                      <span className="flex items-center gap-2.5">
                        <TeamLogo color={team.color} icon={team.code} className="size-7 text-xs" />
                        <span className="min-w-0 leading-tight">
                          <span className="block truncate font-black text-fg uppercase">
                            {team.name}
                          </span>
                          <span className="block text-[10px] font-bold text-fg-faint uppercase">
                            {unit} {team.label}
                            {advances ? (
                              <span className="ml-1.5 font-black text-positive">Final</span>
                            ) : null}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-xs font-black tabular-nums",
                          started ? "bg-brand text-brand-foreground" : "bg-fg/5 text-fg-muted",
                        )}
                      >
                        {row.points}
                      </span>
                    </td>
                    {row.places.map((count, i) => (
                      <td key={i} className="py-2 text-right font-bold text-fg-muted tabular-nums">
                        {count}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
