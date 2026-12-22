import { connection } from "next/server";

import type { RiderRaw } from "@/sports/speedway/data/schema";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { applyStoredRiders } from "@/sports/speedway/data/stored-riders";
import { storedRiderSchema, type StoredRider } from "@/sports/speedway/types/roster-edit";
import { readRecordsByPrefix, saveRecord } from "./results-store";

/**
 * Rider edits and new riders of the current season: one record per rider in the results table
 * (id "roster-<season>-<riderId>", see ROSTER_PREFIX in results-store.ts). No schema change.
 * The edits are global: results-store.ts (`ensureRiders`) applies them to the shared riders
 * (data/stored-riders.ts) on every read, so matches, tournaments and squads use them too.
 */

export const rosterRecordId = (riderId: string) => `roster-${CURRENT_SEASON_ID}-${riderId}`;

/**
 * Saved edits by rider id. Never throws: without SUPABASE_* or on a read error the riders are
 * shown as they are in riders.json.
 */
export async function readRosterEdits(): Promise<Map<string, StoredRider>> {
  // Outside the try: waiting for the request must not be swallowed by the catch below.
  await connection();
  const edits = new Map<string, StoredRider>();
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return edits;

  const prefix = rosterRecordId("");
  try {
    for (const [id, data] of await readRecordsByPrefix(prefix)) {
      const parsed = storedRiderSchema.safeParse(data);
      if (parsed.success) edits.set(id.slice(prefix.length), parsed.data);
    }
  } catch (error) {
    console.error("readRosterEdits failed", error);
  }
  return edits;
}

/** Saves a rider (insert or replace). The caller validates it; throws on database errors. */
export async function saveRosterRider(riderId: string, rider: Omit<StoredRider, "savedAt">) {
  const record: StoredRider = { ...rider, savedAt: new Date().toISOString() };
  await saveRecord(rosterRecordId(riderId), record);
  // This server process sees the edit at once; other requests load it from the database.
  applyStoredRiders(new Map([[riderId, record]]));
}

function toRaw(id: string, stored: StoredRider, base: RiderRaw | undefined): RiderRaw {
  return {
    id,
    firstName: stored.firstName,
    lastName: stored.lastName,
    age: stored.age,
    strength: stored.strength,
    technique: stored.technique,
    fighting: stored.fighting,
    reflex: stored.reflex,
    condition: stored.condition,
    form: base?.form ?? 100,
    // `club` is only a display name in riders.json; the views take the club from `clubId`.
    club: base?.club ?? "",
    clubId: stored.clubId,
    nation: stored.nation,
  };
}

/** riders.json with the saved edits applied; saved riders that are not in riders.json are new riders. */
export function applyRosterEdits(base: RiderRaw[], edits: Map<string, StoredRider>): RiderRaw[] {
  const known = new Set(base.map((rider) => rider.id));
  const merged = base.map((rider) => {
    const edit = edits.get(rider.id);
    return edit ? toRaw(rider.id, edit, rider) : rider;
  });
  for (const [id, edit] of edits) if (!known.has(id)) merged.push(toRaw(id, edit, undefined));
  return merged;
}

export async function readEditedRiders(base: RiderRaw[]): Promise<RiderRaw[]> {
  return applyRosterEdits(base, await readRosterEdits());
}
