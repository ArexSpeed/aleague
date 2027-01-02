"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { CLUB_BY_REF, NATIONS, RIDERS } from "@/sports/speedway/data/season";
import {
  RATING_MAX,
  RATING_MIN,
  RIDER_AGE_MAX,
  RIDER_AGE_MIN,
  RIDER_NAME_MAX,
} from "@/sports/speedway/types/roster-edit";
import { FREE_AGENTS_ID } from "@/sports/speedway/types/roster";
import { readEditedRiders, saveRosterRider } from "./roster-edits";
import { ownerOff } from "./sim-access";
import type { Move } from "./transfers/rules";
import { recordTransfer } from "./transfers/store";

/**
 * Server action behind Teams > Riders > Edit / Add rider > Save. Always writes the current season:
 * earlier seasons cannot be edited, whatever the browser sends. TODO: who may edit, once there are accounts.
 */

type ActionResult = { ok: true } | { ok: false; error: string };

const skill = z.number().int().min(RATING_MIN).max(RATING_MAX);
const name = z.string().trim().min(1).max(RIDER_NAME_MAX);

// The arguments come from the browser: check their shape before anything is validated or stored.
const inputSchema = z.object({
  /** null = a new rider. */
  riderId: z.string().nullable(),
  firstName: name,
  lastName: name,
  age: z.number().int().min(RIDER_AGE_MIN).max(RIDER_AGE_MAX),
  nation: z.string(),
  skills: z.object({
    strength: skill,
    technique: skill,
    fighting: skill,
    reflex: skill,
    condition: skill,
  }),
  /** Club of a new rider (ignored when editing: only a transfer changes the club). */
  clubId: z.string(),
  transfer: z.object({ from: z.string(), to: z.string() }).nullable(),
});

/** Club id for a club id / short code, "" for a free agent, undefined for an unknown club. */
function clubIdOf(ref: string): string | undefined {
  return ref === "" || ref === FREE_AGENTS_ID ? "" : CLUB_BY_REF.get(ref)?.id;
}

export async function saveRosterRiderAction(raw: unknown): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: `Check the fields: names up to ${RIDER_NAME_MAX} characters, age ${RIDER_AGE_MIN}-${RIDER_AGE_MAX}, skills ${RATING_MIN}-${RATING_MAX}`,
    };
  }
  const input = parsed.data;
  if (!NATIONS.some((nation) => nation.code === input.nation))
    return { ok: false, error: "Choose a nation" };

  let riderId: string;
  let clubId: string;
  let move: Move | null = null;

  if (input.riderId === null) {
    const club = clubIdOf(input.clubId);
    if (club === undefined) return { ok: false, error: "Unknown club" };
    riderId = crypto.randomUUID();
    clubId = club;
  } else {
    const current = (await readEditedRiders(RIDERS)).find((rider) => rider.id === input.riderId);
    if (!current) return { ok: false, error: "Unknown rider" };
    riderId = current.id;
    clubId = clubIdOf(current.clubId) ?? "";

    if (input.transfer) {
      const from = clubIdOf(input.transfer.from);
      const to = clubIdOf(input.transfer.to);
      if (from !== clubId)
        return { ok: false, error: "The rider's club has changed, reload the page" };
      if (to === undefined) return { ok: false, error: "Unknown club" };
      if (to === from) return { ok: false, error: "Choose a different club for the transfer" };
      move = { from, to };
      clubId = to;
    }
  }

  try {
    // First the transfer: it refuses a second one in the same season.
    const undoTransfer = move ? await recordTransfer(riderId, move) : null;
    try {
      await saveRosterRider(riderId, {
        firstName: input.firstName,
        lastName: input.lastName,
        age: input.age,
        ...input.skills,
        nation: input.nation,
        clubId,
      });
    } catch (error) {
      await undoTransfer?.();
      throw error;
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not save the rider",
    };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
