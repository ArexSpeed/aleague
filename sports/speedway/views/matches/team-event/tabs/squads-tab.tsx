import { TeamLogo } from "@/components/data/team-logo";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { changeTeamEventRiderAction } from "@/sports/speedway/sim/team-event/actions";
import { TeamLineup } from "./lineup-sheet";

/**
 * Squads tab: a section per team (4 + 1 in fours, 2 + 1 in pairs). The lineup can be changed until
 * the first heat is ridden; after that it is locked.
 */
export function SquadsTab({ match }: { match: EventMatchView }) {
  if (!match.squads) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        The squads are known when the earlier matches are ridden.
      </p>
    );
  }

  const editable = match.heatsPlayed === 0;
  const unit = match.matchFormat === "four-team" ? "Team" : "Pair";

  return (
    <div className="space-y-3 pt-3 pb-3">
      <p className="text-fg-faint text-xs font-semibold">
        {editable
          ? "You can change the lineup until heat 1 is ridden."
          : "The squads are locked: heat 1 has been ridden."}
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
              editable={editable}
              action={changeTeamEventRiderAction}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
