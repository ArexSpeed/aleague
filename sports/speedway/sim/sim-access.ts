import { AuthError, isOwner, requireOwner } from "@/lib/auth/owner";
import { isSimEnabled } from "./sim-config";
import { readSeasonStatus } from "./season-store";
import { ensureSeason } from "./ensure-season";

type Failure = { ok: false; error: string };

/**
 * For server actions that return an ActionResult: null when the caller is the signed-in owner,
 * otherwise the error to return (not thrown, like the other validation errors).
 */
export async function ownerOff(): Promise<Failure | null> {
  try {
    await requireOwner();
    // Every server action passes here before it reads the season data.
    await ensureSeason();
    return null;
  } catch (error) {
    // Anything but a clear 401/403 (Supabase unreachable, missing env) also refuses: fail closed.
    return {
      ok: false,
      error: error instanceof AuthError ? error.message : "Could not check the session",
    };
  }
}

/** For server components: simulation tools are shown to the owner only, and only when SIM_TOOLS is on. */
export async function canSimulate(): Promise<boolean> {
  await ensureSeason();
  return isSimEnabled() && (await isOwner()) && (await readSeasonStatus()) === "active";
}

/** Whether owner edits are available in the active season. */
export async function canEditSeason(): Promise<boolean> {
  await ensureSeason();
  return (await isOwner()) && (await readSeasonStatus()) === "active";
}
