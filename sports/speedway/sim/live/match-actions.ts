"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { applyOrders } from "./orders";
import { openMatch } from "../open-match";
import { matchCapabilities } from "../match-capabilities";
import { readSeasonStatus } from "../season-store";
import { ownerOff } from "../sim-access";
import { readAutoIds, readOrders, saveCoach, saveOrders } from "./store";
import type { MatchOrder } from "@/sports/speedway/types/schedule";

export type MatchActionResult = { ok: true } | { ok: false; error: string };

const substitutionSchema = z.object({
  fixtureId: z.string().min(1),
  heat: z.number().int().min(1),
  gate: z.number().int().min(1).max(4),
  riderId: z.string().min(1),
  kind: z.enum(["normal", "tactic"]),
});

async function liveOff(fixtureId: string): Promise<MatchActionResult | null> {
  const denied = await ownerOff();
  if (denied) return denied;
  if ((await readSeasonStatus()) !== "active") return { ok: false, error: "Season is closed" };
  if (!matchCapabilities(fixtureId).editLineup) return { ok: false, error: "Not available" };
  if (!(await readAutoIds([fixtureId])).has(fixtureId)) {
    return { ok: false, error: "This match is not in Auto mode. Reload the page." };
  }
  return null;
}

/** A change for a heat of an Auto match: checked now, applied by the cron before the heat. */
export async function saveSubstitutionAction(
  fixtureId: string,
  heat: number,
  gate: number,
  riderId: string,
  kind: "normal" | "tactic",
): Promise<MatchActionResult> {
  const parsed = substitutionSchema.safeParse({ fixtureId, heat, gate, riderId, kind });
  if (!parsed.success) return { ok: false, error: "Invalid change" };
  const off = await liveOff(fixtureId);
  if (off) return off;

  const opened = await openMatch(fixtureId);
  if (!opened.ok) return opened;
  const { match } = opened;
  if (heat <= match.heats.length) return { ok: false, error: "This heat has been run" };

  const order: MatchOrder = {
    fixtureId,
    type: "substitution",
    side: "",
    heat,
    position: gate,
    riderId,
    subKind: kind,
    status: "pending",
    reason: null,
  };
  // Check on a copy, together with the orders already waiting.
  const others = (await readOrders(fixtureId)).filter(
    (o) => !(o.type === "substitution" && o.heat === heat && o.position === gate),
  );
  const mine = applyOrders(structuredClone(match), [...others, order], true).find(
    (o) => o.type === "substitution" && o.heat === heat && o.position === gate,
  );
  if (mine?.status === "rejected") return { ok: false, error: mine.reason ?? "Invalid change" };

  await saveOrders([order]);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Auto coach of one team. */
export async function setCoachAction(
  fixtureId: string,
  side: "home" | "away",
  on: boolean,
): Promise<MatchActionResult> {
  if (!z.enum(["home", "away"]).safeParse(side).success || typeof on !== "boolean") {
    return { ok: false, error: "Invalid value" };
  }
  const off = await liveOff(fixtureId);
  if (off) return off;
  await saveCoach(fixtureId, side, on);
  revalidatePath("/", "layout");
  return { ok: true };
}
