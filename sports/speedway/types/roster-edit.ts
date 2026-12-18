import { z } from "zod";

import { RATING_MAX, RATING_MIN } from "./rider-ratings";

/** Limits of the rider form (Teams > Riders). The server action checks the same numbers. */
export const RIDER_AGE_MIN = 16;
export const RIDER_AGE_MAX = 50;
export const RIDER_NAME_MAX = 30;
export { RATING_MAX, RATING_MIN };

const skill = z.number().int().min(RATING_MIN).max(RATING_MAX);

/**
 * What is saved for a rider of the current season: all editable fields (not a diff), so it replaces
 * the riders.json entry with the same id, or adds a new rider when riders.json has no such id.
 * `clubId` "" = free agent.
 */
export const storedRiderSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  age: z.number(),
  strength: skill,
  technique: skill,
  fighting: skill,
  reflex: skill,
  condition: skill,
  nation: z.string(),
  clubId: z.string(),
  savedAt: z.string(),
});

export type StoredRider = z.infer<typeof storedRiderSchema>;
