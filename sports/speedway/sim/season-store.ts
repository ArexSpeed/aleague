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

async function loadSeasonStatus(
  seasonId: string = CURRENT_SEASON_ID,
): Promise<SeasonStatus> {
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
export async function setSeasonStatus(
  seasonId: string,
  status: SeasonStatus,
): Promise<void> {
  const db = supabase();
  if (!db) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  const { error } = await db
    .from(TABLE)
    .update({ status })
    .eq("season_id", seasonId);
  if (error) throw new Error(`Database error: ${error.message}`);
}

export async function assertSeasonWritable(seasonId: string = CURRENT_SEASON_ID): Promise<void> {
  if ((await readSeasonStatus(seasonId)) !== "active") {
    throw new Error("Season is closed");
  }
}
