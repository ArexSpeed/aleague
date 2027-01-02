import { cache } from "react";
import { createClient } from "@supabase/supabase-js";

import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";

export type SeasonStatus = "active" | "closed";

const TABLE = "speedway_seasons";

function createSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    db: { schema: "aleague" },
    auth: { persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

let client: ReturnType<typeof createSupabase> | undefined;
const supabase = () => (client ??= createSupabase());

async function loadSeasonStatus(seasonId: string = CURRENT_SEASON_ID): Promise<SeasonStatus> {
  const db = supabase();
  if (!db) return "closed";

  const { data, error } = await db
    .from(TABLE)
    .select("status")
    .eq("season_id", seasonId)
    .maybeSingle();
  if (error) throw new Error(`Database error: ${error.message}`);
  if (!data) return "closed";
  return data.status === "closed" ? "closed" : "active";
}

/** Current season status. Missing rows and missing configuration fail closed. */
export const readSeasonStatus = cache(loadSeasonStatus);

/** Change status only after the caller has verified ownership. */
export async function setSeasonStatus(seasonId: string, status: SeasonStatus): Promise<void> {
  const db = supabase();
  if (!db) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  const { error } = await db.from(TABLE).update({ status }).eq("season_id", seasonId);
  if (error) throw new Error(`Database error: ${error.message}`);
}

export async function assertSeasonWritable(seasonId: string = CURRENT_SEASON_ID): Promise<void> {
  if ((await readSeasonStatus(seasonId)) !== "active") {
    throw new Error("Season is closed");
  }
}

/** Numbers ("2") of the closed seasons that have a saved History. */
export async function readClosedSeasons(): Promise<string[]> {
  const db = supabase();
  if (!db) return [];

  const { data, error } = await db
    .from(TABLE)
    .select("season_id")
    .eq("status", "closed")
    .neq("history", "{}");
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data ?? []).map((row) => String(row.season_id).replace("season-", ""));
}

/**
 * One part of the saved History of a closed season (`history->part`), so a page does not download
 * the whole column. null = not closed or nothing saved.
 */
export async function readHistoryPart(seasonId: string, part: string): Promise<unknown> {
  const db = supabase();
  if (!db) return null;

  const { data, error } = await db
    .from(TABLE)
    .select(`part:history->${part}`)
    .eq("season_id", seasonId)
    .eq("status", "closed")
    .maybeSingle();
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data as { part?: unknown } | null)?.part ?? null;
}

/**
 * Saves the History and closes the season in one update, so there is never one without the other.
 * The caller verifies ownership and that everything is played.
 */
export async function closeSeason(seasonId: string, history: unknown): Promise<void> {
  const db = supabase();
  if (!db) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  const { data, error } = await db
    .from(TABLE)
    .update({ status: "closed", history })
    .eq("season_id", seasonId)
    .eq("status", "active")
    .select("season_id");
  if (error) throw new Error(`Database error: ${error.message}`);
  if (!data?.length) throw new Error("The season is not active");
}

/** Rows of `speedway_seasons` without the big columns. `savedAt` = version of the saved files. */
export async function readSeasonIndex(): Promise<{ seasonId: string; savedAt: string | null }[]> {
  const db = supabase();
  if (!db) return [];

  const { data, error } = await db.from(TABLE).select("season_id, savedAt:files->>savedAt");
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data ?? []).map((row) => ({
    seasonId: String(row.season_id),
    savedAt: (row.savedAt as string | null) ?? null,
  }));
}

/** Season files saved in the database by `Start new season`. */
export async function readSeasonFilesData(seasonId: string): Promise<unknown> {
  const db = supabase();
  if (!db) return null;

  const { data, error } = await db.from(TABLE).select("files").eq("season_id", seasonId).single();
  if (error) throw new Error(`Database error: ${error.message}`);
  return data.files;
}

/** Results table: the new season gets the carried squads before it exists in `speedway_seasons`. */
const ROWS_TABLE = "speedway_sim_matches";

/**
 * Saves a new season. The insert of the season row is what switches the app to it, so it is last:
 * a failed start leaves the old season current and can be run again.
 */
export async function createSeason(
  seasonId: string,
  files: unknown,
  rows: { fixtureId: string; data: unknown }[],
): Promise<void> {
  const db = supabase();
  if (!db) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  if (rows.length) {
    const { error } = await db.from(ROWS_TABLE).upsert(
      rows.map((row) => ({ season_id: seasonId, fixture_id: row.fixtureId, data: row.data })),
      { onConflict: "season_id,fixture_id" },
    );
    if (error) throw new Error(`Database error: ${error.message}`);
  }
  const { error } = await db.from(TABLE).insert({ season_id: seasonId, status: "active", files });
  if (error) throw new Error(`Database error: ${error.message}`);
}

/**
 * Removes a season and every row of it. The caller verifies ownership and that nothing is played.
 * The season row goes first, so the app is back on the old season even if the rest fails.
 */
export async function deleteSeason(seasonId: string): Promise<void> {
  const db = supabase();
  if (!db) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  for (const table of [TABLE, ROWS_TABLE, "speedway_schedule", "speedway_match_orders", "speedway_transfers"]) {
    const { error } = await db.from(table).delete().eq("season_id", seasonId);
    if (error) throw new Error(`Database error: ${error.message}`);
  }
}
