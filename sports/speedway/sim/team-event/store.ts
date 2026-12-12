import { storedTeamEventSchema, type StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { getRow, getRows, removeMatch, saveRecord } from "../results-store";
import { eventRecordId } from "./setup";

/** Reading and writing multi-nation matches in the results table (id "event-<fixture id>"). No schema change. */

/** The stored match (null = not started) and the reset counter of its row. Throws when the record is damaged. */
export async function getStoredTeamEvent(fixtureId: string) {
  const row = await getRow(eventRecordId(fixtureId));
  if (!row.data) return { attempt: row.attempt, stored: null };
  const parsed = storedTeamEventSchema.safeParse(row.data);
  if (!parsed.success) throw new Error("The stored match is damaged, reset it");
  return { attempt: row.attempt, stored: parsed.data };
}

/** Started matches among the fixtures, by fixture id. A damaged record is left out. */
export async function getStoredTeamEvents(
  fixtureIds: readonly string[],
): Promise<Map<string, StoredTeamEvent>> {
  const rows = await getRows(fixtureIds.map(eventRecordId));
  const events = new Map<string, StoredTeamEvent>();
  for (const fixtureId of fixtureIds) {
    const parsed = storedTeamEventSchema.safeParse(rows.get(eventRecordId(fixtureId))?.data);
    if (parsed.success) events.set(fixtureId, parsed.data);
  }
  return events;
}

export const saveStoredTeamEvent = (fixtureId: string, stored: StoredTeamEvent) =>
  saveRecord(eventRecordId(fixtureId), stored);

/** Empties a match; `reroll` makes the next run of it a different match. */
export const removeStoredTeamEvent = (fixtureId: string, reroll: boolean) =>
  removeMatch(eventRecordId(fixtureId), reroll);
