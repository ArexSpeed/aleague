import { validateEventSubstitution } from "@/sports/speedway/engine/v1/event";
import type { SubstitutionKind } from "@/sports/speedway/engine/v1";
import type { StoredTeamEvent, TeamEventFixture } from "@/sports/speedway/types/team-event";
import { eventSetupOf } from "./setup";

/**
 * Plans (or takes back) a substitution of a heat that has not been ridden. Pure: no I/O. The error messages
 * are shown to the user. scripts/check-event-subs.ts tests this file.
 */

export type ChangeSubstitutionResult =
  | { ok: true; substitutions: NonNullable<StoredTeamEvent["substitutions"]> }
  | { ok: false; error: string };

export function changeEventSubstitution(input: {
  fixture: TeamEventFixture;
  stored: StoredTeamEvent;
  heat: number;
  gate: number;
  /** Null takes the substitution on this gate back. */
  riderId: string | null;
  kind: SubstitutionKind;
}): ChangeSubstitutionResult {
  const { fixture, stored, heat, gate, riderId, kind } = input;
  const setup = eventSetupOf(stored, fixture);
  const next = structuredClone(stored.substitutions ?? {});
  const key = String(heat);

  if (riderId === null) {
    if (heat <= stored.heats.length) return { ok: false, error: "Heat has already been ridden" };
    delete next[key]?.[String(gate)];
    if (next[key] && Object.keys(next[key]).length === 0) delete next[key];
    return { ok: true, substitutions: next };
  }

  const rider = setup.teams.flat().find((r) => r.id === riderId);
  if (!rider) return { ok: false, error: "Rider is not in a squad of this match" };

  const check = validateEventSubstitution(setup, stored.heats, heat, gate, { rider, kind });
  if (!check.ok) return check;

  next[key] = { ...next[key], [String(gate)]: { riderId, kind } };
  return { ok: true, substitutions: next };
}
