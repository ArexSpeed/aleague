/**
 * Calibration of the heat engine. Measured with `scripts/check-engine-balance.ts`:
 * the best riders (rating 88+) average about 2.4-2.6 points per heat and win about half of their heats.
 */

/**
 * Flattens the gap between riders: effective = SKILL_PIVOT + SKILL_SPREAD * (skill * form - SKILL_PIVOT).
 * 1 = no flattening, 0.6 = a 10 point gap in skill counts as 6.
 */
export const SKILL_SPREAD = 0.6;

/** Skill value the flattening is centred on (the mean rating of the riders in the data is about 73). */
export const SKILL_PIVOT = 75;

/**
 * Widens every random range of a lap (and only the range: its centre, which depends on skill, stays).
 * The final width is NOISE_SCALE * luck.
 */
export const NOISE_SCALE = 3;

/** Random speed offset in m/s (+/-) shared by all four laps of one rider in one heat, so it does not average out. */
export const HEAT_OFFSET = 0.4;

/** Hidden form of the day: skills of a rider in a match are multiplied by 1 +/- DAY_FORM_RANGE. */
export const DAY_FORM_RANGE = 0.06;
