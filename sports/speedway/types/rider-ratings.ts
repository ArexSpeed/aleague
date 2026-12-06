import { z } from "zod";

/** The five skills and the form of a rider, as the engine reads them (engine/v1 EngineRider). */

/** The engine works on 30-100: below 30 a skill counts as 0, 100 is the top. */
export const RATING_MIN = 30;
export const RATING_MAX = 100;

const rating = z.number().int().min(RATING_MIN).max(RATING_MAX);

export const riderRatingsSchema = z.object({
  strength: rating,
  technique: rating,
  fighting: rating,
  reflex: rating,
  condition: rating,
  /** Form in percent. */
  form: rating,
});

export type RiderRatings = z.infer<typeof riderRatingsSchema>;
export type RatingKey = keyof RiderRatings;
export type SkillKey = Exclude<RatingKey, "form">;

/** The five skills in the order of the UI (S T F R C). */
export const SKILL_FIELDS: readonly { key: SkillKey; label: string; name: string }[] = [
  { key: "strength", label: "S", name: "Strength" },
  { key: "technique", label: "T", name: "Technique" },
  { key: "fighting", label: "F", name: "Fighting" },
  { key: "reflex", label: "R", name: "Reflex" },
  { key: "condition", label: "C", name: "Condition" },
];

/** The fields of the edit dialog: the skills, then the form. */
export const RATING_FIELDS: readonly { key: RatingKey; label: string; name: string }[] = [
  ...SKILL_FIELDS,
  { key: "form", label: "Form", name: "Form" },
];
