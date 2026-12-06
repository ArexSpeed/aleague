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
  /** A team leading by this many points or more changes nothing. */
  safeLead: number;
};

export const DEFAULT_COACH: CoachProfile = {
  runs: 100,
  screenRuns: 25,
  finalists: 2,
  evidenceRuns: 40,
  evidencePrior: 3,
  minGainNormal: 0.45,
  minGainTactic: 0.35,
  maxChangesPerHeat: 2,
  safeLead: 12,
};
