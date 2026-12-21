import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import {
  resetTeamEventAction,
  setTeamEventHeatAction,
  simulateTeamEventAction,
  startTeamEventHeatAction,
  undoTeamEventHeatAction,
} from "@/sports/speedway/sim/team-event/actions";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";
import { gateLabel } from "../../individual-tournament/format";
import { SetIndividualHeatForm } from "../../individual-tournament/sim/set-heat-form";

/**
 * Test tools (SIM_TOOLS) of a multi-nation match: Start (simulate) and Set (choose the result) for the next
 * heat, Simulate match, Undo and Reset. Heats are ridden in order, so Start and Set work on the next heat only.
 */
export function EventSimBar({ match }: { match: EventMatchView }) {
  if (!isSimEnabled() || !match.teams || match.readOnly) return null;

  const next = match.nextHeat === null ? null : match.heats[match.nextHeat - 1]!;

  return (
    <section className="rounded-2xl border border-dashed border-line p-3">
      <h3 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">Test tools</h3>

      {next ? (
        <div className="mt-2 flex flex-wrap items-start gap-2">
          <SimButton tone="primary" action={startTeamEventHeatAction.bind(null, match.id)}>
            Start heat {next.number}
          </SimButton>
          <SetIndividualHeatForm
            fixtureId={match.id}
            action={setTeamEventHeatAction}
            heatPoints={match.heatPoints}
            starts={next.starts.map((start) => ({
              gate: start.gate,
              label: gateLabel(start.gate),
              helmet: start.helmet,
              name: `${start.code} ${start.number ?? ""} ${start.firstName} ${start.lastName}`.trim(),
            }))}
          />
        </div>
      ) : (
        <p className="mt-2 text-xs font-semibold text-fg-faint">The match is finished.</p>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        {next ? (
          <SimButton action={simulateTeamEventAction.bind(null, match.id)}>
            Simulate match
          </SimButton>
        ) : null}
        {match.heatsPlayed > 0 ? (
          <>
            <SimButton
              action={undoTeamEventHeatAction.bind(null, match.id)}
              disabled={match.locked !== null}
              title={match.locked ?? undefined}
            >
              Undo last heat
            </SimButton>
            <SimButton
              tone="danger"
              action={resetTeamEventAction.bind(null, match.id)}
              disabled={match.locked !== null}
              title={match.locked ?? undefined}
            >
              Reset match
            </SimButton>
          </>
        ) : null}
      </div>
      {match.locked ? (
        <p className="text-fg-faint mt-2 text-xs font-semibold">
          Undo and Reset are off: {match.locked}.
        </p>
      ) : null}
    </section>
  );
}