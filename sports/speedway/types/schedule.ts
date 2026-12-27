import { z } from "zod";

/** Schemas are the source of truth; TS types are derived from them. */

export const matchModeSchema = z.enum(["manual", "auto"]);

export const scheduleEntrySchema = z.object({
  fixtureId: z.string(),
  mode: matchModeSchema,
  /** ISO timestamps (UTC). */
  startsAt: z.string().nullable(),
  nextHeatAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  coachHome: z.boolean(),
  coachAway: z.boolean(),
});

export const matchOrderSchema = z.object({
  fixtureId: z.string(),
  type: z.enum(["squad", "substitution"]),
  /** "" for a substitution: the gate of the heat already tells the side. */
  side: z.enum(["", "home", "away"]),
  /** 0 = squad change before heat 1. */
  heat: z.number().int().min(0),
  /** Squad slot, or the gate of the heat. */
  position: z.number().int().min(1),
  riderId: z.string(),
  subKind: z.enum(["normal", "tactic"]).nullable(),
  status: z.enum(["pending", "applied", "rejected"]),
  reason: z.string().nullable(),
});

export type MatchMode = z.infer<typeof matchModeSchema>;
export type ScheduleEntry = z.infer<typeof scheduleEntrySchema>;
export type MatchOrder = z.infer<typeof matchOrderSchema>;
