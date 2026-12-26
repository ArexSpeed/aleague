import { z } from "zod";

import { TEAM_EVENT_TAGS } from "../sim/team-event/ids";
import { helmetSchema } from "./match";

export const teamEventFormatSchema = z.enum(["four-team", "pairs-6", "pairs-8", "regio-4team"]);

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

const storedEventHeatRiderSchema = z.object({
  riderId: z.string().min(1),
  /** Team index of the match (the letter or the pair number minus 1). */
  team: z.number().int().nonnegative(),
  slot: z.number().int().positive(),
  gate: z.number().int().min(1).max(4),
  helmet: helmetSchema,
  substitution: z.enum(["normal", "tactic"]).optional(),
  laps: z.array(z.number()),
  time: z.number().nullable(),
  position: z.number().int().min(1).max(4),
  points: z.number().int().nonnegative(),
});

const storedEventHeatSchema = z.object({
  number: z.number().int().positive(),
  nominated: z.boolean(),
  source: z.enum(["sim", "set"]),
  time: z.number().nullable(),
  teamPoints: z.array(z.number().int().nonnegative()),
  riders: z.array(storedEventHeatRiderSchema).length(4),
});

/**
 * What the results table (`speedway_sim_matches`, jsonb) holds for a multi-nation match, under the id
 * "event-<fixture id>". Nations and squads are fixed when the match starts.
 */
export const storedTeamEventSchema = z.object({
  /** Same seed = same match. A reset changes it. */
  seed: z.string().min(1),
  engine: z.string().min(1),
  /** How much luck there is, see DEFAULT_LUCK. */
  luck: z.number().positive(),
  weather: z.enum(["sun", "cloud", "rain"]),
  /** Nation codes by team index: index 0 = team A (fours) or pair 1 (pairs). Drawn from the seed. */
  nations: z.array(z.string().min(1)).min(2),
  /** Rider ids by team index, then by slot (starters first, the reserve last). */
  squads: z.array(z.array(z.string().min(1))),
  /** Heats ridden so far, in order. The match is finished at format.heats.length. */
  heats: z.array(storedEventHeatSchema),
  /** Planned substitutions: heat number -> gate (1-4) -> who rides instead of the planned rider (JSON keys are strings). */
  substitutions: z
    .record(
      z.string(),
      z.record(
        z.string(),
        z.object({
          riderId: z.string().min(1),
          kind: z.enum(["normal", "tactic"]),
          /** Made by the coach (dropped again on Undo). */
          auto: z.boolean().optional(),
        }),
      ),
    )
    .optional(),
});
export type StoredTeamEvent = z.infer<typeof storedTeamEventSchema>;
