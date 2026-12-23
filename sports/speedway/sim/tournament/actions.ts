"use server";

import { revalidatePath } from "next/cache";

import { finishEvent, getEventFormat } from "@/sports/speedway/engine/v1/event";
import { isSimEnabled, simLuck } from "../sim-config";
import { ownerOff } from "../sim-access";
import { eventSetupOf } from "../team-event/setup";
import { getStoredTeamEvent, saveStoredTeamEvent } from "../team-event/store";
import { loadTournament } from "./load";
import { newStoredTournamentMatch, tournamentEventFixture, tournamentHost } from "./setup";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Simulate round: every unfinished match of this round that has its clubs. */
export async function simulateTournamentRoundAction(
  competition: string,
  roundId: string,
): Promise<ActionResult> {
  if (!isSimEnabled()) {
    return { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };
  }
  const denied = await ownerOff();
  if (denied) return denied;
  try {
    const state = await loadTournament(competition);
    const round = state?.rounds.find((item) => item.def.id === roundId);
    if (!state || !round) return { ok: false, error: "Unknown round" };
    const heatsTotal = getEventFormat(state.matchFormat).heats.length;

    const simulated = await Promise.all(
      round.groups.map(async (group) => {
        if (!group.clubIds || (group.stored && group.stored.heats.length >= heatsTotal)) {
          return false;
        }
        let stored = group.stored;
        if (!stored) {
          const { attempt } = await getStoredTeamEvent(group.fixtureId);
          stored = newStoredTournamentMatch({
            fixtureId: group.fixtureId,
            matchFormat: state.matchFormat,
            attempt,
            luck: simLuck(),
            clubIds: group.clubIds,
          });
        }
        const host = tournamentHost(stored.nations, state.ranking);
        stored.heats = finishEvent(
          eventSetupOf(stored, tournamentEventFixture(state.def, group.fixtureId, host)),
          stored.heats,
        );
        await saveStoredTeamEvent(group.fixtureId, stored);
        return true;
      }),
    );

    if (!simulated.some(Boolean)) {
      return {
        ok: false,
        error: "Nothing to simulate: finished or waiting for the previous round",
      };
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Something went wrong" };
  }
}
