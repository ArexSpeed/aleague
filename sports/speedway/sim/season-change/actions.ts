"use server";

import { revalidatePath } from "next/cache";

import { assertSeasonFiles } from "@/sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { seasonNumber } from "@/sports/speedway/data/current-season";
import { JUNIOR_MAX_AGE, overall } from "@/sports/speedway/engine/v1/squad";
import { squadKindSchema, storedSquadSchema } from "@/sports/speedway/types/national-squad";

import { NATIONAL_SQUAD_SIZE, squadRecordId } from "../national-squad";
import { createSeason, deleteSeason, readClosedSeasons, readSeasonStatus } from "../season-store";
import { ownerOff } from "../sim-access";
import { loadNextSeason } from "./load-next";
import { canUndoSeasonStart } from "./undo";
import { carrySquad } from "./squads";

type ActionResult = { ok: true } | { ok: false; error: string };

const failed = (error: unknown, fallback: string): ActionResult => ({
  ok: false,
  error: error instanceof Error ? error.message : fallback,
});

/** Saved national squads of the old season, without riders who cannot play in them any more. */
function carriedSquads(next: Awaited<ReturnType<typeof loadNextSeason>>) {
  const candidates = [...next.riders, ...next.juniors].flatMap((rider) =>
    rider.nation
      ? [{ id: rider.id, nation: rider.nation, age: rider.age, rating: overall(rider) }]
      : [],
  );
  const prefix = `squad-${next.fromId}-`;
  return next.rows.flatMap((row) => {
    if (!row.fixture_id.startsWith(prefix)) return [];
    const [nation, kindRaw] = row.fixture_id.slice(prefix.length).split("-");
    const kind = squadKindSchema.safeParse(kindRaw);
    const saved = storedSquadSchema.safeParse(row.data);
    if (!nation || !kind.success || !saved.success) return [];
    const carried = carrySquad(saved.data.riderIds, candidates, nation, kind.data, {
      size: NATIONAL_SQUAD_SIZE,
      juniorMaxAge: JUNIOR_MAX_AGE,
    });
    if (!carried) return [];
    return [
      {
        fixtureId: squadRecordId(next.toId, nation, kind.data),
        data: { riderIds: carried.riderIds, savedAt: new Date().toISOString() },
      },
    ];
  });
}

/** Summary > Start new season: builds the files of the next season, saves them and switches to it. */
export async function startNewSeason(): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;

  try {
    const closed =
      (await readSeasonStatus()) === "closed" &&
      (await readClosedSeasons()).includes(seasonNumber(CURRENT_SEASON_ID));
    if (!closed) return { ok: false, error: "End the current season first" };

    const next = await loadNextSeason();
    // Exactly what will come back from the jsonb column, checked before anything is saved.
    const files = JSON.parse(
      JSON.stringify({ ...next.files, savedAt: new Date().toISOString() }),
    ) as typeof next.files;
    assertSeasonFiles(files);
    await createSeason(next.toId, files, carriedSquads(next));
  } catch (error) {
    console.error("startNewSeason failed", error);
    return failed(error, "Could not start the season");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Summary > Undo season start: deletes the new season and goes back, only while nothing is played. */
export async function undoSeasonStart(): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;

  try {
    if (!(await canUndoSeasonStart())) {
      return { ok: false, error: "This season has results, it cannot be undone" };
    }
    await deleteSeason(CURRENT_SEASON_ID);
  } catch (error) {
    console.error("undoSeasonStart failed", error);
    return failed(error, "Could not undo the season start");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
