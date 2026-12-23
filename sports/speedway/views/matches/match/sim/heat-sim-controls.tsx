import { resetMatchAction, undoHeatAction } from "@/sports/speedway/sim/actions";
import { matchCapabilities, SIM_UNAVAILABLE_HINT } from "@/sports/speedway/sim/match-capabilities";
import { canSimulate } from "@/sports/speedway/sim/sim-access";
import type { Heat, Match } from "@/sports/speedway/types/match";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";
import { SetHeatForm } from "./set-heat-form";
import { StartHeatButton } from "./start-heat-button";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";

/**
 * Aside > Heat, test tools: Set (choose the result) and Start (simulate) for the next heat.
 * Heats are played in order, so the buttons only exist on the next unplayed heat.
 */
export async function HeatSimControls({ match, heat }: { match: Match; heat: Heat }) {
  if (!(await canSimulate()) || parseHistoryMatchId(match.id)) return null;

  const played = match.heats.filter((h) => h.homePoints !== null).length;
  const isNext = heat.number === played + 1;
  const disabledReason = matchCapabilities(match.id).simulate ? undefined : SIM_UNAVAILABLE_HINT;

  return (
    <section className="border-line rounded-2xl border border-dashed p-3">
      <h3 className="text-fg-faint text-[11px] font-black tracking-wider uppercase">Test tools</h3>

      {isNext ? (
        <div className="mt-2 flex flex-wrap items-start gap-2">
          <StartHeatButton
            fixtureId={match.id}
            savedSquads={match.squads}
            disabledReason={disabledReason}
          />
          <SetHeatForm
            fixtureId={match.id}
            disabledReason={disabledReason}
            starts={[...heat.riders]
              .sort((a, b) => a.gate - b.gate)
              .map((r) => ({
                gate: r.gate,
                helmet: r.helmet,
                side: r.side,
                name: `${r.firstName} ${r.lastName}`,
              }))}
          />
          {disabledReason ? (
            <p className="text-fg-faint basis-full text-xs font-semibold">{disabledReason}</p>
          ) : null}
        </div>
      ) : (
        <p className="text-fg-faint mt-2 text-xs font-semibold">
          {heat.homePoints !== null
            ? "This heat has been run."
            : played === match.heats.length
              ? "The match is over."
              : `Run heat ${played + 1} first.`}
        </p>
      )}

      {played > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <SimButton
            action={undoHeatAction.bind(null, match.id)}
            disabled={Boolean(disabledReason)}
            title={disabledReason}
          >
            Undo last heat
          </SimButton>
          <SimButton
            tone="danger"
            action={resetMatchAction.bind(null, match.id)}
            disabled={Boolean(disabledReason)}
            title={disabledReason}
          >
            Reset match
          </SimButton>
        </div>
      ) : null}
    </section>
  );
}
