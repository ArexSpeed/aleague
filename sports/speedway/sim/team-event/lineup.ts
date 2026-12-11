import { JUNIOR_MAX_AGE } from "@/sports/speedway/engine/v1/squad";
import { eventSquadSize, getEventFormat } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent, TeamEventFixture } from "@/sports/speedway/types/team-event";
import { RIDER_BY_ID } from "../match-setup";
import { squadKindOf } from "../national-squad";

/**
 * Lineup of a multi-nation match before heat 1: who rides under which number. Pure: no I/O.
 * scripts/check-event-lineup.ts tests this file.
 */

export type ChangeRiderResult = { ok: true; squads: string[][] } | { ok: false; error: string };

/**
 * Puts a rider on a seat (slot 1 = first starter, the last slot = the reserve) of a team.
 * - A rider who is already in the team's squad swaps numbers with the rider on that seat.
 * - A rider from outside takes the seat, the rider on it leaves the squad.
 * The messages are shown to the user.
 */
export function changeEventRider(input: {
  fixture: TeamEventFixture;
  stored: StoredTeamEvent;
  team: number;
  slot: number;
  riderId: string;
}): ChangeRiderResult {
  const { fixture, stored, team, slot, riderId } = input;
  const format = getEventFormat(fixture.matchFormat);
  const size = eventSquadSize(format);

  if (stored.heats.length > 0) {
    return { ok: false, error: "The match has started, the squads are locked" };
  }
  const squad = stored.squads[team];
  if (!Number.isInteger(team) || !squad) return { ok: false, error: "Unknown team" };
  if (!Number.isInteger(slot) || slot < 1 || slot > size) {
    return { ok: false, error: `A squad has seats 1-${size}` };
  }

  const rider = RIDER_BY_ID.get(riderId);
  if (!rider) return { ok: false, error: "Unknown rider" };
  if (rider.nation !== stored.nations[team]) {
    return { ok: false, error: `Rider is not from ${stored.nations[team]}` };
  }
  if (squadKindOf(fixture.competitionId) === "junior" && rider.age > JUNIOR_MAX_AGE) {
    return {
      ok: false,
      error: `Only juniors (${JUNIOR_MAX_AGE} or younger) can ride in this competition`,
    };
  }

  const next = [...squad];
  const from = next.indexOf(riderId);
  if (from === slot - 1) return { ok: true, squads: stored.squads.map((ids) => [...ids]) };
  if (from >= 0) {
    [next[slot - 1], next[from]] = [next[from]!, next[slot - 1]!];
  } else {
    next[slot - 1] = riderId;
  }

  if (new Set(next).size !== next.length) {
    return { ok: false, error: "A rider can be in the squad only once" };
  }
  return { ok: true, squads: stored.squads.map((ids, i) => (i === team ? next : [...ids])) };
}
