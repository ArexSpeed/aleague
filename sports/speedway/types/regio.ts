import { z } from "zod";

const positiveInt = z.number().int().positive();

export const regioRoundSchema = z.object({
  /** r1, r2, ... in order, used in match ids (tournaments-regio-<group>-<round>). */
  id: z.string().regex(/^r[1-9]\d*$/),
  label: z.string().min(1),
  /** Club numbers inside the group (1-6): the host and its three guests. */
  host: positiveInt,
  guests: z.tuple([positiveInt, positiveInt, positiveInt]),
});

export const regioGroupDefSchema = z.object({
  /** 1-8, the number used in the URL, the filter and match ids. */
  number: positiveInt,
  /** Region (regions.json) whose clubs form the group. */
  regionId: z.string().min(1),
  /** Optional manual numbering: club ids, the first one gets number 1. Without it the numbers are drawn. */
  clubOrder: z.array(z.string().min(1)).optional(),
});

export const regioDefinitionSchema = z.object({
  id: z.literal("tournaments-regio"),
  matchFormat: z.literal("regio-4team"),
  groupSize: positiveInt,
  groups: z.array(regioGroupDefSchema).min(1),
  /** Club numbers inside a group are drawn; the seed makes the draw repeatable. */
  numbering: z.object({ method: z.literal("seeded-random"), seed: z.string().min(1) }),
  rounds: z.array(regioRoundSchema).min(1),
  /** The best `size` clubs of the group table ride the final; the host is the first of them. */
  final: z.object({ id: z.literal("final"), label: z.string().min(1), size: positiveInt }),
  lineup: z.object({
    minJuniorsAmongRiders: z.number().int().nonnegative(),
    reserveMustBeJunior: z.boolean(),
  }),
});

export type RegioRound = z.infer<typeof regioRoundSchema>;
export type RegioDefinition = z.infer<typeof regioDefinitionSchema>;

/** A group with its clubs in the order of their numbers: `clubIds[0]` is club 1. */
export type RegioGroup = {
  number: number;
  regionId: string;
  clubIds: string[];
};

/**
 * A four-team match of a group. `participants` = [host, guest 1, guest 2, guest 3];
 * null until the final is filled from the group table.
 */
export const regioFixtureSchema = z.object({
  id: z.string(),
  competition: z.literal("tournaments-regio"),
  group: positiveInt,
  /** r1-r6 or "final". */
  round: z.string(),
  participants: z.tuple([
    z.string().nullable(),
    z.string().nullable(),
    z.string().nullable(),
    z.string().nullable(),
  ]),
});

export type RegioFixture = z.infer<typeof regioFixtureSchema>;
