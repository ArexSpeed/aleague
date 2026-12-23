import { canSimulate } from "@/sports/speedway/sim/sim-access";
import { simulateTournamentRoundAction } from "@/sports/speedway/sim/tournament/actions";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tools above the tournament fixtures: simulate the shown round. */
export async function TournamentSimBar({
  competition,
  round,
  label,
}: {
  competition: string;
  round: string;
  label: string;
}) {
  if (!(await canSimulate())) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-fg-faint text-[10px] font-black tracking-wider uppercase">
        Test tools
      </span>
      <SimButton
        tone="primary"
        action={simulateTournamentRoundAction.bind(null, competition, round)}
      >
        Simulate {label.toLowerCase()}
      </SimButton>
    </div>
  );
}
