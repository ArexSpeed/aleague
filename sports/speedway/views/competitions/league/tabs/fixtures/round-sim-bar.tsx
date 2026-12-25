import { SimButton } from "@/sports/speedway/views/sim/sim-button";
import {
  resetSeasonAction,
  simulateNationRoundAction,
  simulateRoundAction,
} from "@/sports/speedway/sim/actions";
import { canSimulate } from "@/sports/speedway/sim/sim-access";

/** Test tools above the fixtures: simulate the next round of the selected leagues/nations, or wipe all results. */
export async function RoundSimBar({
  group,
  matchday,
  nationCompetition,
  label,
}: {
  group: string;
  matchday: number | null;
  nationCompetition?: "nation-league" | "nation-junior" | "nation-games";
  /** Replaces "round N" on the button, e.g. "semi-finals". */
  label?: string;
}) {
  if (!(await canSimulate())) return null;

  const simAction =
    matchday !== null
      ? nationCompetition
        ? simulateNationRoundAction.bind(null, nationCompetition, matchday)
        : simulateRoundAction.bind(null, group, matchday)
      : null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-fg-faint text-[10px] font-black tracking-wider uppercase">
        Test tools
      </span>
      {simAction && matchday !== null ? (
        <SimButton tone="primary" action={simAction}>
          Simulate {label ?? `round ${matchday}`}
        </SimButton>
      ) : null}
      <SimButton tone="danger" action={resetSeasonAction}>
        Reset season
      </SimButton>
    </div>
  );
}
