import type { GrandPrixFixtureView } from "@/sports/speedway/api/grand-prix";
import {
  resetGrandPrixSeasonAction,
  simulateGrandPrixTournamentAction,
} from "@/sports/speedway/sim/grand-prix/actions";
import { simulateIndividualRoundAction } from "@/sports/speedway/sim/individual/actions";
import { canSimulate } from "@/sports/speedway/sim/sim-access";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tools above the individual fixtures: simulate the next round. */

async function Bar({
  label,
  action,
  tone = "primary",
}: {
  label: string;
  action: () => Promise<unknown>;
  tone?: "primary" | "danger";
}) {
  if (!(await canSimulate())) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-fg-faint text-[10px] font-black tracking-wider uppercase">
        Test tools
      </span>
      <SimButton tone={tone} action={action}>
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

/**
 * GP and GPE: the next tournament that is not finished (GP rounds go in order).
 * GP only: "Reset GP season" throws away the rounds and the frozen field of this division (the GPE stays).
 */
export function GrandPrixSimBar({
  fixtures,
  division,
}: {
  fixtures: GrandPrixFixtureView[];
  division: string;
}) {
  const next = fixtures.find((fixture) => fixture.status !== "finished");
  const canReset = fixtures.some(
    (fixture) => fixture.stage === "gp" && fixture.status !== "not-started",
  );
  if (!next && !canReset) return null;
  return (
    <>
      {next ? (
        <Bar
          label={next.stage === "gpe" ? "Simulate GPE" : `Simulate round ${next.round}`}
          action={simulateGrandPrixTournamentAction.bind(null, next.id)}
        />
      ) : null}
      {canReset ? (
        <Bar
          tone="danger"
          label={`Reset GP season (${division})`}
          action={resetGrandPrixSeasonAction.bind(null, division)}
        />
      ) : null}
    </>
  );
}
