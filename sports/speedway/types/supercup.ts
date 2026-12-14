import { z } from "zod";

const positiveInt = z.number().int().positive();
const leagueId = z.string().min(1);

export const superCupSourceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("league-champion"), leagueId }),
  z.object({ type: z.literal("defender") }),
  z.object({ type: z.literal("cup-winner") }),
  z.object({ type: z.literal("regio-winner"), group: positiveInt }),
  z.object({ type: z.literal("pairs-winner") }),
  z.object({ type: z.literal("fours-winner") }),
]);

/** Who fills a free place, in this order. */
export const superCupReserveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("league-place"), leagueId, place: positiveInt }),
  z.object({ type: z.literal("cup-place"), place: positiveInt.min(2).max(4) }),
  z.object({ type: z.literal("club-ranking") }),
]);

export const superCupDefinitionSchema = z
  .object({
    id: z.literal("cup-supercup"),
    size: positiveInt,
    slots: z.array(z.object({ id: z.string().min(1), source: superCupSourceSchema })),
    reserve: z.array(superCupReserveSchema).min(1),
    /** Winner of the previous season, null in the first one. */
    defender: z.string().min(1).nullable(),
    /** r1, r2, ... used in match ids (cup-supercup-<round>-<pair>-<leg>). */
    rounds: z.array(z.object({ id: z.string().regex(/^r[1-9]\d*$/), label: z.string().min(1) })),
    legs: positiveInt.max(2),
    /** Test only: `size` club ids replace the qualification. Empty in a real season. */
    testField: z.array(z.string().min(1)).default([]),
  })
  .superRefine((def, ctx) => {
    const issue = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: "custom", message, path });

    if (def.slots.length !== def.size) issue(`expected ${def.size} slots`, ["slots"]);
    if (2 ** def.rounds.length !== def.size) issue("rounds do not match the size", ["rounds"]);
    def.rounds.forEach((round, i) => {
      if (round.id !== `r${i + 1}`) issue(`expected "r${i + 1}"`, ["rounds", i, "id"]);
    });
    const test = def.testField;
    if (test.length > 0 && (test.length !== def.size || new Set(test).size !== def.size)) {
      issue(`testField needs ${def.size} different clubs or nothing`, ["testField"]);
    }
  });

export type SuperCupDefinition = z.infer<typeof superCupDefinitionSchema>;
export type SuperCupSource = z.infer<typeof superCupSourceSchema>;
export type SuperCupReserve = z.infer<typeof superCupReserveSchema>;
