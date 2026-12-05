import { z } from "zod";

/** `open`: any rider of the nation (League, Games, 4Teams, Pairs). `junior`: juniors only (Nation Junior). */
export const squadKindSchema = z.enum(["open", "junior"]);

/** What the results table (`speedway_sim_matches`, jsonb) holds for one national squad. Not a match. */
export const storedSquadSchema = z.object({
  riderIds: z.array(z.string()),
  savedAt: z.string(),
});

export type SquadKind = z.infer<typeof squadKindSchema>;
export type StoredSquad = z.infer<typeof storedSquadSchema>;
