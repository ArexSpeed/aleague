import type { GrandPrixFixtureView } from "@/sports/speedway/api/grand-prix";
import { simulateGrandPrixTournamentAction } from "@/sports/speedway/sim/grand-prix/actions";
import { simulateIndividualRoundAction } from "@/sports/speedway/sim/individual/actions";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tools above the individual fixtures: simulate the next round. */

function Bar({ label, action }: { label: string; action: () => Promise<unknown> }) {
  if (!isSimEnabled()) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-[10px] font-black tracking-wider text-fg-faint uppercase">
        Test tools
      </span>
      <SimButton tone="primary" action={action}>
        {label}
      </SimButton>
    </div>
  );
}

/** National cycles: the round is ridden by every nation of the division at once. */
export function IndividualRoundSimBar({
  division,
  round,
}: {
  division: string;
  /** Next unfinished round, null when the season of this division is over. */
  round: number | null;
}) {
  if (round === null) return null;
  return (
    <Bar
      label={`Simulate round ${round} (all nations)`}
      action={simulateIndividualRoundAction.bind(null, division, round)}
    />
  );
}

/** GP and GPE: the next tournament that is not finished (GP rounds go in order). */
export function GrandPrixSimBar({ fixtures }: { fixtures: GrandPrixFixtureView[] }) {
  const next = fixtures.find((fixture) => fixture.status !== "finished");
  if (!next) return null;
  return (
    <Bar
      label={next.stage === "gpe" ? "Simulate GPE" : `Simulate round ${next.round}`}
      action={simulateGrandPrixTournamentAction.bind(null, next.id)}
    />
  );
}
