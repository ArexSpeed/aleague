import { TeamLogo } from "@/components/data/team-logo";
import { canEditSeason } from "@/sports/speedway/sim/sim-access";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { changeTeamEventRiderAction } from "@/sports/speedway/sim/team-event/actions";
import type { EventParams } from "../event-params";
import { TeamLineup } from "./lineup-sheet";
import { SquadTable } from "./squad-table";

/**
 * Squads tab: before heat 1, the lineup can be changed. Once heat 1 is ridden,
 * each team/pair shows its run-by-run scoring table.
 */
export async function SquadsTab({ match, params }: { match: EventMatchView; params: EventParams }) {
  if (!match.squads || !match.teams) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        The squads are known when the earlier matches are ridden.
      </p>
    );
  }

  const open = match.heatsPlayed === 0;
  const editable = open && (await canEditSeason());
  const unit = match.matchFormat.startsWith("pairs") ? "Pair" : "Team";

  if (!editable) {
    const standingOf = new Map(match.standings.map((row) => [row.team, row]));
    return (
      <div className="space-y-3 pt-3 pb-3">
        <p className="text-fg-faint text-xs font-semibold">
          {open
            ? "Sign in to change the lineup."
            : "The squads are locked: heat 1 has been ridden."}
        </p>
        <div className="grid gap-3 xl:grid-cols-2">
          {match.teams.map((team) => {
            const standing = standingOf.get(team.index);
            const teamRiders = match.riders.filter((r) => r.team === team.index);
            return (
              <SquadTable
                key={team.index}
                match={match}
                team={team}
                riders={teamRiders}
                points={standing?.points ?? 0}
                winner={match.status === "finished" && standing?.position === 1}
                params={params}
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-3 pb-3">
      <p className="text-fg-faint text-xs font-semibold">
        You can change the lineup until heat 1 is ridden.
      </p>
      <div className="grid gap-3 xl:grid-cols-2">
        {match.squads.map((squad) => (
          <section key={squad.team.index} className="border-line bg-surface rounded-2xl border p-3">
            <header className="border-line flex items-center gap-3 border-b pb-2">
              <TeamLogo
                color={squad.team.color}
                icon={squad.team.code}
                className="size-8 text-sm"
              />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="text-fg block truncate text-sm font-black uppercase">
                  {squad.team.name}
                </span>
                <span className="text-fg-faint block text-[11px] font-bold uppercase">
                  {unit} {squad.team.label}
                </span>
              </span>
            </header>
            <TeamLineup
              matchId={match.id}
              squad={squad}
              editable
              action={changeTeamEventRiderAction}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
