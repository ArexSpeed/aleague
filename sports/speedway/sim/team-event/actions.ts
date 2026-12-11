"use server";

import { revalidatePath } from "next/cache";

import {
  finishEvent,
  getEventFormat,
  playEventHeat,
  setEventHeat,
} from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent, TeamEventFixture } from "@/sports/speedway/types/team-event";
import { nationSquadsOf } from "../national-squad-store";
import { isSimEnabled, simLuck } from "../sim-config";
import type { SubstitutionKind } from "@/sports/speedway/engine/v1";
import { changeEventRider } from "./lineup";
import { changeEventSubstitution } from "./substitute";
import { loadResolveInput } from "./context";
import { idleDependents, lockedReason, resolveNations } from "./resolve";
import { eventSetupOf, newStoredTeamEvent, TEAM_EVENT_FIXTURE_BY_ID } from "./setup";
import { getStoredTeamEvent, removeStoredTeamEvent, saveStoredTeamEvent } from "./store";

/**
 * Server actions behind Start / Set / Undo / Simulate / Reset of a multi-nation match. Test version only
 * (SIM_TOOLS). Every action returns an ActionResult, none throws.
 */

type ActionResult = { ok: true } | { ok: false; error: string };

const refresh = () => revalidatePath("/", "layout");

const failure = (error: unknown): ActionResult => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong",
});

const simOff = (): ActionResult | null =>
  isSimEnabled()
    ? null
    : { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };

function fixtureOf(fixtureId: string): TeamEventFixture {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(fixtureId);
  if (!fixture) throw new Error(`Unknown match ${fixtureId}`);
  return fixture;
}

/**
 * Nations of a match that has not started: the seeding, or the places of earlier matches that are finished
 * (resolve.ts). A later stage waits for the earlier ones.
 */
async function nationsOf(fixture: TeamEventFixture): Promise<string[]> {
  const nations = resolveNations(await loadResolveInput(fixture.competitionId), fixture);
  if (!nations)
    throw new Error("The nations of this match are not known yet: finish the earlier matches");
  return nations;
}

/**
 * A match that a later one waits for cannot be taken back once that later match has started. A later match that
 * is only saved (squads picked, no heat) is dropped, because its nations may change.
 */
async function guardEarlier(fixtureId: string): Promise<ActionResult | null> {
  const fixture = fixtureOf(fixtureId);
  const input = await loadResolveInput(fixture.competitionId);
  const reason = lockedReason(input, fixture);
  if (reason) return { ok: false, error: `Cannot change this match: ${reason}` };
  for (const id of idleDependents(input, fixture)) await removeStoredTeamEvent(id, false);
  return null;
}

/**
 * Runs `change` on the match and saves it. A match that has not started is created here, which also
 * freezes its nations and squads.
 */
async function mutate(
  fixtureId: string,
  change: (stored: StoredTeamEvent, fixture: TeamEventFixture) => void,
  { simTool = true }: { simTool?: boolean } = {},
): Promise<ActionResult> {
  const off = simTool ? simOff() : null;
  if (off) return off;
  try {
    const fixture = fixtureOf(fixtureId);
    const { attempt, stored: existing } = await getStoredTeamEvent(fixtureId);

    let stored = existing;
    if (!stored) {
      const nations = await nationsOf(fixture);
      stored = newStoredTeamEvent({
        fixture,
        attempt,
        luck: simLuck(),
        nations,
        nationSquads: await nationSquadsOf(fixture.competitionId, nations),
      });
    }
    if (stored.heats.length >= getEventFormat(fixture.matchFormat).heats.length) {
      return { ok: false, error: "The match is finished" };
    }

    change(stored, fixture);
    await saveStoredTeamEvent(fixtureId, stored);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Start: simulate the next heat. */
export async function startTeamEventHeatAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored, fixture) => {
    stored.heats.push(playEventHeat(eventSetupOf(stored, fixture), stored.heats));
  });
}

/** Set: the next heat with a result chosen by hand. `positions[gate - 1]` = finishing position 1-4. */
export async function setTeamEventHeatAction(
  fixtureId: string,
  positions: number[],
): Promise<ActionResult> {
  return mutate(fixtureId, (stored, fixture) => {
    stored.heats.push(setEventHeat(eventSetupOf(stored, fixture), stored.heats, positions));
  });
}

/** Simulate match: ride every heat that is left. */
export async function simulateTeamEventAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored, fixture) => {
    stored.heats = finishEvent(eventSetupOf(stored, fixture), stored.heats);
  });
}

/** Takes back the last heat. The match stays saved with 0 heats, so the draw and the squads stay as they were. */
export async function undoTeamEventHeatAction(fixtureId: string): Promise<ActionResult> {
  const off = simOff();
  if (off) return off;
  try {
    const { stored } = await getStoredTeamEvent(fixtureId);
    if (!stored || stored.heats.length === 0) {
      return { ok: false, error: "There is no heat to take back" };
    }
    const blocked = await guardEarlier(fixtureId);
    if (blocked) return blocked;
    stored.heats.pop();
    await saveStoredTeamEvent(fixtureId, stored);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Throws the match away; the next run of it is a different match (new letters, new day form). */
export async function resetTeamEventAction(fixtureId: string): Promise<ActionResult> {
  const off = simOff();
  if (off) return off;
  try {
    const blocked = await guardEarlier(fixtureId);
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
    (stored, fixture) => {
      const result = changeEventRider({ fixture, stored, team, slot, riderId });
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
    (stored, fixture) => {
      const result = changeEventSubstitution({ fixture, stored, heat, gate, riderId, kind });
      if (!result.ok) throw new Error(result.error);
      stored.substitutions = result.substitutions;
    },
    { simTool: false },
  );
}
