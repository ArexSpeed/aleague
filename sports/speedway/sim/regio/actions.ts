"use server";

import { revalidatePath } from "next/cache";

import { REGIO_DEFINITION, REGIO_FIXTURES } from "@/sports/speedway/data/season";
import { finishEvent, getEventFormat } from "@/sports/speedway/engine/v1/event";
import { isSimEnabled, simLuck } from "../sim-config";
import { ownerOff } from "../sim-access";
import { eventSetupOf } from "../team-event/setup";
import { getStoredTeamEvent, saveStoredTeamEvent } from "../team-event/store";
import { loadRegioResults } from "./load";
import { newStoredRegioMatch, regioEventFixture } from "./setup";
import { regioParticipants } from "./state";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Simulate round: every unfinished match of this round (r1-r6 or final) in one group, or in all of them. */
export async function simulateRegioRoundAction(
  round: string,
  group: string,
): Promise<ActionResult> {
  if (!isSimEnabled()) {
    return { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };
  }
  const denied = await ownerOff();
  if (denied) return denied;
  try {
    const fixtures = REGIO_FIXTURES.filter(
      (f) => f.round === round && (group === "all" || String(f.group) === group),
    );
    const results = await loadRegioResults();
    const heatsTotal = getEventFormat(REGIO_DEFINITION.matchFormat).heats.length;

    const simulated = await Promise.all(
      fixtures.map(async (fixture) => {
        const { attempt, stored: existing } = await getStoredTeamEvent(fixture.id);
        if (existing && existing.heats.length >= heatsTotal) return false;

        // A started match keeps its clubs; a new one takes them from the schedule or the group table.
        const clubIds = existing?.nations ?? regioParticipants(fixture, results);
        if (!clubIds) return false;

        const stored =
          existing ?? newStoredRegioMatch({ fixture, attempt, luck: simLuck(), clubIds });
        stored.heats = finishEvent(
          eventSetupOf(stored, regioEventFixture(fixture, clubIds)),
          stored.heats,
        );
        await saveStoredTeamEvent(fixture.id, stored);
        return true;
      }),
    );

    if (!simulated.some(Boolean)) {
      return { ok: false, error: "Nothing to simulate: finished or waiting for the group rounds" };
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Something went wrong" };
  }
}
