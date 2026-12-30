import { heatCount, planCoachMoves, playNextHeat, type Side } from "@/sports/speedway/engine/v1";
import { formatOfCompetition } from "./match-format";
import { FIXTURE_BY_ID, setupOf } from "./match-setup";
import type { StoredMatch } from "./results-store";

const totalHeats = (match: StoredMatch) =>
  heatCount(formatOfCompetition(FIXTURE_BY_ID.get(match.fixtureId)?.competitionId ?? ""));

/**
 * Runs the next heat: first both coaches make their changes (saved in the match with `auto: true`),
 * then the heat is ridden. Substitutions the user planned stay as they are, the coaches work around them.
 */
export function playHeatByCoach(
  match: StoredMatch,
  sides: readonly Side[] = ["home", "away"],
): void {
  for (const move of planCoachMoves(setupOf(match), match.heats, undefined, sides)) {
    match.substitutions ??= {};
    match.substitutions[move.heat] ??= {};
    match.substitutions[move.heat]![move.gate] = {
      riderId: move.riderId,
      kind: move.kind,
      auto: true,
    };
  }
  match.heats.push(playNextHeat(setupOf(match), match.heats));
}

/** Plays all the heats that are left, with the coaches. */
export function finishMatchByCoach(match: StoredMatch): void {
  const total = totalHeats(match);
  while (match.heats.length < total) playHeatByCoach(match);
}

/** Forgets the coach's changes of the heats not ridden (after Undo). The user's changes stay. */
export function dropCoachMoves(match: StoredMatch): void {
  for (const [heat, byGate] of Object.entries(match.substitutions ?? {})) {
    if (Number(heat) <= match.heats.length) continue;
    for (const [gate, substitution] of Object.entries(byGate)) {
      if (substitution.auto) delete byGate[Number(gate)];
    }
  }
}
