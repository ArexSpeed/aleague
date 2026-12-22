import type { StoredRider } from "@/sports/speedway/types/roster-edit";
import { RIDERS, RIDER_BY_ID } from "./season";

/**
 * Applies the rider edits saved in the database (Teams > Riders) to the season's riders, in place:
 * RIDERS and RIDER_BY_ID are the one source of riders for the match engine, tournaments, national
 * squads and every view, so an edit of skills, age, club or nation is global. A saved rider that is
 * not in riders.json is a new rider and is added. Idempotent: applying the same edits again changes nothing.
 */
export function applyStoredRiders(edits: ReadonlyMap<string, StoredRider>): void {
  for (const [id, edit] of edits) {
    const fields = {
      firstName: edit.firstName,
      lastName: edit.lastName,
      age: edit.age,
      strength: edit.strength,
      technique: edit.technique,
      fighting: edit.fighting,
      reflex: edit.reflex,
      condition: edit.condition,
      nation: edit.nation,
      // "" = free agent. riders.json `club` is only a display name; views use `clubId`.
      clubId: edit.clubId,
    };
    const rider = RIDER_BY_ID.get(id);
    if (rider) {
      Object.assign(rider, fields);
    } else {
      const created = { id, form: 100, club: "", ...fields };
      RIDERS.push(created);
      RIDER_BY_ID.set(id, created);
    }
  }
}
