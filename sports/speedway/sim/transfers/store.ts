import { cache } from "react";
import { connection } from "next/server";

import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";

import { supabase } from "../results-store";
import { assertSeasonWritable } from "../season-store";
import { planTransfer, type Move } from "./rules";

const TABLE = "speedway_transfers";

export type Transfer = Move & { seasonId: string; riderId: string };

type Row = { season_id: string; rider_id: string; from_club: string; to_club: string };

const toTransfer = (row: Row): Transfer => ({
  seasonId: row.season_id,
  riderId: row.rider_id,
  from: row.from_club,
  to: row.to_club,
});

/** Every saved transfer. `failed` = the database could not be read (e.g. the table is missing). */
async function loadTransfers(): Promise<{ transfers: Transfer[]; failed: boolean }> {
  await connection();
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { transfers: [], failed: false };
  }
  const transfers: Transfer[] = [];
  // Supabase returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase()
      .from(TABLE)
      .select("season_id, rider_id, from_club, to_club")
      .order("season_id")
      .order("rider_id")
      .range(from, from + 999);
    if (error) {
      console.error("readTransfers failed", error);
      return { transfers: [], failed: true };
    }
    transfers.push(...(data as Row[]).map(toTransfer));
    if (data.length < 1000) break;
  }
  return { transfers, failed: false };
}

export const readTransfers = cache(loadTransfers);

/**
 * Saves (or cancels) the transfer of a rider in the current season and returns how to undo that,
 * for the case the rider cannot be saved afterwards. Throws when the transfer is not allowed.
 * The caller verifies ownership.
 */
export async function recordTransfer(riderId: string, move: Move): Promise<() => Promise<void>> {
  await assertSeasonWritable();
  const table = () => supabase().from(TABLE);
  const key = { season_id: CURRENT_SEASON_ID, rider_id: riderId };
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(`Database error: ${error.message}`);
  };

  const { data, error } = await table().select("from_club, to_club").match(key).maybeSingle();
  check(error);
  const existing = data ? { from: String(data.from_club), to: String(data.to_club) } : null;
  const row = (m: Move) => ({ ...key, from_club: m.from, to_club: m.to });
  const plan = planTransfer(existing, move);

  if (plan === "refuse") throw new Error("This rider has already been transferred this season");
  if (plan === "cancel") {
    check((await table().delete().match(key)).error);
    return async () => check((await table().insert(row(existing!))).error);
  }
  check((await table().insert(row(move))).error);
  return async () => check((await table().delete().match(key)).error);
}
