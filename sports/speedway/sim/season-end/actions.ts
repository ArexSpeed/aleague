"use server";

import { revalidatePath, updateTag } from "next/cache";

import { historyCacheTag } from "@/sports/speedway/api/history-store";
import { seasonNumber } from "@/sports/speedway/data/current-season";
import { CURRENT_FILES, CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { readSeasonRows } from "../results-store";
import { closeSeason, readSeasonStatus } from "../season-store";
import { ownerOff } from "../sim-access";
import { buildSeasonSnapshot } from "./snapshot";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Summary > End season: checks that everything is played, saves the History and closes the season. */
export async function endSeason(): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;

  try {
    if ((await readSeasonStatus()) !== "active") {
      return { ok: false, error: "The season is already closed" };
    }
    const { history, unfinished, warnings } = buildSeasonSnapshot(
      CURRENT_SEASON_ID,
      CURRENT_FILES,
      await readSeasonRows(),
    );
    if (unfinished.length) {
      return { ok: false, error: `Not finished: ${unfinished.join(", ")}` };
    }
    for (const warning of warnings) console.warn(`endSeason: ${warning}`);
    await closeSeason(CURRENT_SEASON_ID, history);
  } catch (error) {
    console.error("endSeason failed", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not end the season",
    };
  }
  updateTag(historyCacheTag(seasonNumber(CURRENT_SEASON_ID)));
  revalidatePath("/", "layout");
  return { ok: true };
}
