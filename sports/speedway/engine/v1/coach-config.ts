/** How a coach decides. Starting values, tuned with scripts/check-coach.ts. */
export type CoachProfile = {
  /** Monte Carlo runs per compared lineup of one heat. More = steadier decisions, slower match. */
  runs: number;
  /** Runs used to screen every candidate; only the best `finalists` get the full `runs`. */
  screenRuns: number;
  finalists: number;
  /** Runs per heat already ridden, used to say how well a rider did against what was expected. */
  evidenceRuns: number;
  /** A rider's heats counted as "unknown": evidence weight = k / (k + prior). */
  evidencePrior: number;
  /** Expected own points a normal substitution must add to the heat. */
  minGainNormal: number;
  /** Expected own points a tactical substitution must add to the heat (a tactic is used once per rider). */
  minGainTactic: number;
  /** Substitutions of one team in one heat (2 = the double tactic). */
  maxChangesPerHeat: number;
  /** A team leading by this many points or more stops chasing points (only rotation). */
  safeLead: number;
  /** Rotation: the pure reserve rides when the team leads by this much... */
  rotationLead: number;
  /** ...or trails by this much. */
  rotationDeficit: number;
  /** No rotation before this heat. */
  rotationFromHeat: number;
  /** Rides the pure reserve gets through rotation. */
  rotationRides: number;
};

export const DEFAULT_COACH: CoachProfile = {
  runs: 100,
  screenRuns: 25,
  finalists: 2,
  evidenceRuns: 40,
  evidencePrior: 3,
  minGainNormal: 0.25,
  minGainTactic: 0.15,
  maxChangesPerHeat: 2,
  safeLead: 14,
  rotationLead: 16,
  rotationDeficit: 20,
  rotationFromHeat: 8,
  rotationRides: 1,
};

/**
 * How much the default match squad varies from match to match: the overall rating of a rider is moved by
 * up to +/- this share before the best are picked. 0 = always the same squad.
 */
export const SQUAD_ROTATION = 0.08;
