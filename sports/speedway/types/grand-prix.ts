import { z } from "zod";

import { individualDivisionSchema, individualScoringSchema } from "./individual";

const positiveInt = z.number().int().positive();

export const GRAND_PRIX_SOURCES = ["previous-top", "national-champion", "gpe"] as const;
export const grandPrixSourceSchema = z.enum(GRAND_PRIX_SOURCES);
export type GrandPrixSource = z.infer<typeof grandPrixSourceSchema>;

export const grandPrixDefinitionSchema = z
  .object({
    id: z.literal("grand-prix"),
    rounds: positiveInt,
    /** A division with a shorter season than `rounds`; it rides the first venues. */
    roundsByDivision: z
      .object({ junior: positiveInt.optional(), open: positiveInt.optional() })
      .default({}),
    ridersPerRound: positiveInt,
    divisions: z.array(individualDivisionSchema).min(1),
    qualification: z.object({
      championPlace: positiveInt,
      qualifierPlaces: z.array(positiveInt).min(1),
      requireFinished: z.boolean(),
    }),
    previousTop: z.record(individualDivisionSchema, z.array(z.string().min(1))).default({
      junior: [],
      open: [],
    }),
    roundPoints: z.array(z.number().int().nonnegative()).min(1),
    scoring: individualScoringSchema,
    seed: z.string().min(1),
    venues: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        city: z.string().min(1).nullable(),
      }),
    ),
    notes: z.array(z.string()).default([]),
  })
  .superRefine((def, ctx) => {
    const issue = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: "custom", message, path });

    if (new Set(def.divisions).size !== def.divisions.length)
      issue("duplicate division", ["divisions"]);
    for (const [division, rounds] of Object.entries(def.roundsByDivision)) {
      if (rounds > def.rounds)
        issue("more rounds than the season has", ["roundsByDivision", division]);
    }
    if (def.venues.length !== def.rounds) issue(`expected ${def.rounds} venues`, ["venues"]);
    if (new Set(def.venues.map((venue) => venue.id)).size !== def.venues.length)
      issue("duplicate venue id", ["venues"]);
    if (def.roundPoints.length !== def.ridersPerRound)
      issue(`expected ${def.ridersPerRound} round points`, ["roundPoints"]);
    if (def.roundPoints.some((value, i) => i > 0 && value > def.roundPoints[i - 1]!))
      issue("points must not grow with the place", ["roundPoints"]);
    if (def.qualification.qualifierPlaces.includes(def.qualification.championPlace))
      issue("the champion does not ride the GPE", ["qualification", "qualifierPlaces"]);

    for (const [division, riderIds] of Object.entries(def.previousTop)) {
      if (!def.divisions.some((item) => item === division))
        issue("division is not in the definition", ["previousTop", division]);
      if (new Set(riderIds).size !== riderIds.length)
        issue("duplicate rider", ["previousTop", division]);
    }
  });

export type GrandPrixDefinition = z.infer<typeof grandPrixDefinitionSchema>;

export const grandPrixFieldSchema = z.object({
  entrants: z
    .array(
      z.object({
        riderId: z.string().min(1),
        source: grandPrixSourceSchema,
        gpeRank: positiveInt.nullable(),
      }),
    )
    .min(1),
  selectedAt: z.string(),
});
export type GrandPrixField = z.infer<typeof grandPrixFieldSchema>;

export const gpQualificationSchema = z.object({
  riderId: z.string().min(1),
  source: grandPrixSourceSchema,
  gpeRank: positiveInt.nullable(),
});
export type GpQualification = z.infer<typeof gpQualificationSchema>;

export const gpSeasonStandingSchema = z.object({
  riderId: z.string().min(1),
  rank: positiveInt,
  points: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  lastRoundPlace: positiveInt.nullable(),
  results: z.array(z.number().int().min(1).max(16)),
});
export type GpSeasonStanding = z.infer<typeof gpSeasonStandingSchema>;

export const gpSeasonTableSchema = z.array(gpSeasonStandingSchema);
