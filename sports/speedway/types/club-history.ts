import { z } from "zod";

/** Club competitions that have a place in the season history (and, apart from regio, a medal column). */
export const historyKindSchema = z.enum(["league", "cup", "supercup", "pairs", "fours", "regio"]);

const historyPlaceSchema = z.object({
  teamId: z.string(),
  place: z.number(),
  /** Only the leagues: the final table line. */
  points: z.number().optional(),
  won: z.number().optional(),
  draw: z.number().optional(),
  lose: z.number().optional(),
});

/**
 * Club results of one finished season, cut from its archive (backups/<season>/archive.json) by
 * scripts/build-club-history.ts. Small enough to ship with the app; the full archive is not.
 */
export const seasonHistorySchema = z.object({
  seasonId: z.string(),
  competitions: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: historyKindSchema,
      places: z.array(historyPlaceSchema),
    }),
  ),
});

export type HistoryKind = z.infer<typeof historyKindSchema>;
export type SeasonHistory = z.infer<typeof seasonHistorySchema>;
