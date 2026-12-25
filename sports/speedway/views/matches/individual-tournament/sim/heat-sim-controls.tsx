import type {
  IndividualTournamentData,
  TournamentHeatView,
} from "@/sports/speedway/api/individual";
import { INDIVIDUAL_16 } from "@/sports/speedway/sim/individual/format";
import {
  resetIndividualTournamentAction,
  setIndividualHeatAction,
  simulateIndividualTournamentAction,
  startIndividualHeatAction,
  undoIndividualHeatAction,
} from "@/sports/speedway/sim/individual/actions";
import {
  resetGrandPrixTournamentAction,
  setGrandPrixHeatAction,
  simulateGrandPrixTournamentAction,
  startGrandPrixHeatAction,
  undoGrandPrixHeatAction,
} from "@/sports/speedway/sim/grand-prix/actions";
import { canSimulate } from "@/sports/speedway/sim/sim-access";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";
import { gateLabel } from "../format";
import { SetIndividualHeatForm } from "./set-heat-form";

/**
 * Aside > Heat, test tools: Start (simulate) and Set (choose the result) for the next heat,
 * Simulate tournament, Undo and Reset. Heats are ridden in order (21 after 20, 22 after 21), so
 * Start and Set only exist on the next heat.
 */
export async function HeatSimControls({
  tournament,
  heat,
}: {
  tournament: IndividualTournamentData;
  heat: TournamentHeatView;
}) {
  if (!(await canSimulate()) || tournament.readOnly) return null;
  const actions =
    tournament.competition === "country"
      ? {
          start: startIndividualHeatAction,
          set: setIndividualHeatAction,
          simulate: simulateIndividualTournamentAction,
          undo: undoIndividualHeatAction,
          reset: resetIndividualTournamentAction,
        }
      : {
          start: startGrandPrixHeatAction,
          set: setGrandPrixHeatAction,
          simulate: simulateGrandPrixTournamentAction,
          undo: undoGrandPrixHeatAction,
          reset: resetGrandPrixTournamentAction,
        };

  const isNext = heat.number === tournament.nextHeat;
  const finished = tournament.nextHeat === null;

  return (
    <section className="border-line rounded-2xl border border-dashed p-3">
      <h3 className="text-fg-faint text-[11px] font-black tracking-wider uppercase">Test tools</h3>

      {isNext ? (
        <div className="mt-2 flex flex-wrap items-start gap-2">
          <SimButton tone="primary" action={actions.start.bind(null, tournament.id)}>
            Start
          </SimButton>
          <SetIndividualHeatForm
            fixtureId={tournament.id}
            action={actions.set}
            heatPoints={[...INDIVIDUAL_16.heatPoints]}
            starts={heat.riders.map((start) => ({
              gate: start.gate,
              label: gateLabel(start.gate),
              helmet: start.helmet,
              name: `${start.firstName} ${start.lastName}`,
            }))}
          />
        </div>
      ) : (
        <p className="text-fg-faint mt-2 text-xs font-semibold">
          {heat.played
            ? "This heat has been run."
            : finished
              ? "The tournament is finished."
              : `Run ${tournament.heats[tournament.nextHeat! - 1]!.title} first.`}
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        {finished ? null : (
          <SimButton action={actions.simulate.bind(null, tournament.id)}>
            Simulate tournament
          </SimButton>
        )}
        {tournament.heatsPlayed > 0 ? (
          <>
            <SimButton action={actions.undo.bind(null, tournament.id)}>Undo last heat</SimButton>
            <SimButton tone="danger" action={actions.reset.bind(null, tournament.id)}>
              Reset tournament
            </SimButton>
          </>
        ) : null}
      </div>
    </section>
  );
}
