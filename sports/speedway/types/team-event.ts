import { z } from "zod";

import { TEAM_EVENT_TAGS } from "../sim/team-event/ids";

export const teamEventFormatSchema = z.enum(["four-team", "pairs-8"]);

/** A place in an earlier stage of the same competition. */
export const qualifierSchema = z.object({
  stage: z.string(),
  place: z.number().int().positive(),
});

/** A stage is one match. Its nations come from the seeding or from earlier stages. */
export const teamEventStageSchema = z.union([
  z.strictObject({
    id: z.string(),
    label: z.string(),
    /** Positions (1-based) in seedOrder. */
    seeds: z.array(z.number().int().positive()),
  }),
  z.strictObject({
    id: z.string(),
    label: z.string(),
    qualifiers: z.array(qualifierSchema),
  }),
]);

export const teamEventDefinitionSchema = z.object({
  id: z.enum(TEAM_EVENT_TAGS),
  matchFormat: teamEventFormatSchema,
  juniors: z.enum(["none", "only"]),
  /** Nation code. One host for the whole competition. */
  host: z.string(),
  /** Nation codes, best first. */
  seedOrder: z.array(z.string()),
  stages: z.array(teamEventStageSchema).min(1),
});

export const nationEventsSchema = z.object({
  note: z.string().optional(),
  competitions: z.array(teamEventDefinitionSchema),
});

export type TeamEventFormatId = z.infer<typeof teamEventFormatSchema>;
export type TeamEventStage = z.infer<typeof teamEventStageSchema>;
export type TeamEventDefinition = z.infer<typeof teamEventDefinitionSchema>;

/** One side of a match: a known nation, or a place that is not decided yet. */
export type TeamEventSlot = { nation: string } | z.infer<typeof qualifierSchema>;

export type TeamEventFixture = {
  /** "<competitionId>-<stage>", e.g. nation-fours-semi-1. */
  id: string;
  competitionId: TeamEventDefinition["id"];
  stage: string;
  label: string;
  matchFormat: TeamEventFormatId;
  juniors: TeamEventDefinition["juniors"];
  host: string;
  slots: TeamEventSlot[];
};
