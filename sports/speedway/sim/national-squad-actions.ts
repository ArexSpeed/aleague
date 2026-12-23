"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { NATIONS } from "@/sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { squadKindSchema } from "@/sports/speedway/types/national-squad";
import { validateNationalSquad } from "./national-squad";
import { saveNationalSquad } from "./national-squad-store";
import { ownerOff } from "./sim-access";

/**
 * Server action behind Select squad > Save. Picking a squad is a game function, not a simulation tool,
 * so there is no SIM_TOOLS guard. TODO: who may edit, once there are accounts.
 */

type ActionResult = { ok: true } | { ok: false; error: string };

// The arguments come from the browser: check their shape before anything is validated or stored.
const inputSchema = z.object({
  nationCode: z.string(),
  kind: squadKindSchema,
  riderIds: z.array(z.string()),
});

export async function saveNationalSquadAction(
  nationCode: string,
  kind: string,
  riderIds: string[],
): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;
  const input = inputSchema.safeParse({ nationCode, kind, riderIds });
  if (!input.success) return { ok: false, error: "Invalid squad data" };
  if (!NATIONS.some((nation) => nation.code === input.data.nationCode)) {
    return { ok: false, error: "Unknown nation" };
  }

  const result = validateNationalSquad(input.data.nationCode, input.data.kind, input.data.riderIds);
  if (!result.ok) return result;

  try {
    await saveNationalSquad(
      CURRENT_SEASON_ID,
      input.data.nationCode,
      input.data.kind,
      input.data.riderIds,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not save the squad",
    };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
