import { finishMatchWithCoach } from "@/sports/speedway/engine/v1";
import { setupOf } from "./match-setup";
import type { StoredMatch } from "./results-store";

/**
 * Plays the rest of a match with a coach on both teams and records what the coaches changed
 * (`auto: true`). Substitutions the user planned stay as they are, the coaches work around them.
 */
export function finishMatchByCoach(match: StoredMatch): void {
  const { heats, moves } = finishMatchWithCoach(setupOf(match), match.heats);
  match.heats = heats;

  match.substitutions ??= {};
  for (const move of moves) {
    match.substitutions[move.heat] ??= {};
    match.substitutions[move.heat]![move.gate] = {
      riderId: move.riderId,
      kind: move.kind,
      auto: true,
    };
  }
}
