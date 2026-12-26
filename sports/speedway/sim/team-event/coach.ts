import {
  getEventFormat,
  planEventCoachMoves,
  playEventHeat,
} from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { eventSetupOf } from "./setup";

type SetupFixture = Parameters<typeof eventSetupOf>[1];

/**
 * Runs the next heat of a multi-team match: first the coaches make their changes (saved with `auto: true`),
 * then the heat is ridden. Changes the user planned stay as they are.
 */
export function playEventHeatByCoach(stored: StoredTeamEvent, fixture: SetupFixture): void {
  for (const move of planEventCoachMoves(eventSetupOf(stored, fixture), stored.heats)) {
    stored.substitutions ??= {};
    stored.substitutions[move.heat] = {
      ...stored.substitutions[move.heat],
      [move.gate]: { riderId: move.riderId, kind: move.kind, auto: true },
    };
  }
  stored.heats.push(playEventHeat(eventSetupOf(stored, fixture), stored.heats));
}

/** Plays all the heats that are left, with the coaches. */
export function finishEventByCoach(stored: StoredTeamEvent, fixture: SetupFixture): void {
  const total = getEventFormat(fixture.matchFormat).heats.length;
  while (stored.heats.length < total) playEventHeatByCoach(stored, fixture);
}

/** Forgets the coach's changes of the heats not ridden (after Undo). The user's changes stay. */
export function dropEventCoachMoves(stored: StoredTeamEvent): void {
  for (const [heat, byGate] of Object.entries(stored.substitutions ?? {})) {
    if (Number(heat) <= stored.heats.length) continue;
    for (const [gate, substitution] of Object.entries(byGate)) {
      if (substitution.auto) delete byGate[gate];
    }
  }
}
