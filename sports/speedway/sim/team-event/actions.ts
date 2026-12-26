"use server";

import { revalidatePath } from "next/cache";

import { setEventHeat } from "@/sports/speedway/engine/v1/event";
import type { SubstitutionKind } from "@/sports/speedway/engine/v1";
import type { StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { ownerOff } from "../sim-access";
import { regioAdapter } from "../regio/adapter";
import { parseRegioFixtureId } from "../regio/fixtures";
import { isSimEnabled } from "../sim-config";
import { tournamentAdapter } from "../tournament/adapter";
import { parseTournamentFixtureId } from "../tournament/ids";
import type { ActionResult, MatchAdapter } from "./adapter";
import { dropEventCoachMoves, finishEventByCoach, playEventHeatByCoach } from "./coach";
import { nationAdapter } from "./nation-adapter";
import { eventSetupOf } from "./setup";
import { getStoredTeamEvent, removeStoredTeamEvent, saveStoredTeamEvent } from "./store";
import { changeEventSubstitution } from "./substitute";

/**
 * Server actions behind Start / Set / Undo / Simulate / Reset of a match of more than two teams (Nation
 * Fours and Pairs, club Regio). Test version only (SIM_TOOLS). Every action returns an ActionResult, none throws.
 */

const refresh = () => revalidatePath("/", "layout");

const failure = (error: unknown): ActionResult => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong",
});

const simOff = async (): Promise<ActionResult | null> =>
  isSimEnabled()
    ? ownerOff()
    : { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };

async function adapterOf(fixtureId: string): Promise<MatchAdapter> {
  if (parseRegioFixtureId(fixtureId)) return regioAdapter(fixtureId);
  if (parseTournamentFixtureId(fixtureId)) return tournamentAdapter(fixtureId);
  return nationAdapter(fixtureId);
}

/**
 * Runs `change` on the match and saves it. A match that has not started is created here, which also
 * freezes its teams and squads.
 */
async function mutate(
  fixtureId: string,
  change: (stored: StoredTeamEvent, match: MatchAdapter) => void,
  { simTool = true }: { simTool?: boolean } = {},
): Promise<ActionResult> {
  const off = simTool ? await simOff() : await ownerOff();
  if (off) return off;
  try {
    const match = await adapterOf(fixtureId);
    const { attempt, stored: existing } = await getStoredTeamEvent(fixtureId);

    const stored = existing ?? (await match.create(attempt));
    if (stored.heats.length >= match.heatsTotal) {
      return { ok: false, error: "The match is finished" };
    }

    change(stored, match);
    await saveStoredTeamEvent(fixtureId, stored);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Start: simulate the next heat. */
export async function startTeamEventHeatAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored, match) => {
    playEventHeatByCoach(stored, match.setupFixture(stored));
  });
}

/** Set: the next heat with a result chosen by hand. `positions[gate - 1]` = finishing position 1-4. */
export async function setTeamEventHeatAction(
  fixtureId: string,
  positions: number[],
): Promise<ActionResult> {
  return mutate(fixtureId, (stored, match) => {
    const setup = eventSetupOf(stored, match.setupFixture(stored));
    stored.heats.push(setEventHeat(setup, stored.heats, positions));
  });
}

/** Simulate match: ride every heat that is left. */
export async function simulateTeamEventAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored, match) => {
    finishEventByCoach(stored, match.setupFixture(stored));
  });
}

/** Takes back the last heat. The match stays saved with 0 heats, so the draw and the squads stay as they were. */
export async function undoTeamEventHeatAction(fixtureId: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const { stored } = await getStoredTeamEvent(fixtureId);
    if (!stored || stored.heats.length === 0) {
      return { ok: false, error: "There is no heat to take back" };
    }
    const blocked = await (await adapterOf(fixtureId)).guard();
    if (blocked) return blocked;
    stored.heats.pop();
    dropEventCoachMoves(stored);
    await saveStoredTeamEvent(fixtureId, stored);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Throws the match away; the next run of it is a different match (new letters, new day form). */
export async function resetTeamEventAction(fixtureId: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const blocked = await (await adapterOf(fixtureId)).guard();
    if (blocked) return blocked;
    await removeStoredTeamEvent(fixtureId, true);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Squads: puts a rider on a seat of a team, before heat 1 only. A rider from the squad swaps numbers, a rider
 * from outside takes the seat. Picking a lineup is a game function, not a simulation tool: no SIM_TOOLS guard
 * (like saveNationalSquadAction). TODO: who may edit, once there are accounts.
 */
export async function changeTeamEventRiderAction(
  fixtureId: string,
  team: number,
  slot: number,
  riderId: string,
): Promise<ActionResult> {
  return mutate(
    fixtureId,
    (stored, match) => {
      const result = match.changeRider(stored, team, slot, riderId);
      if (!result.ok) throw new Error(result.error);
      stored.squads = result.squads;
      delete stored.substitutions;
    },
    { simTool: false },
  );
}

/**
 * Substitutions: plans who rides instead of the planned rider on a gate of a heat that has not been ridden
 * (`riderId` null takes it back). The rules are in engine/v1/event/substitutions.ts. A game function, not a
 * simulation tool: no SIM_TOOLS guard.
 */
export async function setTeamEventSubstitutionAction(
  fixtureId: string,
  heat: number,
  gate: number,
  riderId: string | null,
  kind: SubstitutionKind,
): Promise<ActionResult> {
  return mutate(
    fixtureId,
    (stored, match) => {
      const fixture = match.setupFixture(stored);
      const result = changeEventSubstitution({ fixture, stored, heat, gate, riderId, kind });
      if (!result.ok) throw new Error(result.error);
      stored.substitutions = result.substitutions;
    },
    { simTool: false },
  );
}
