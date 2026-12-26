import { z } from "zod";

/** Schemas are the source of truth; TS types are derived from them. */

export const sideSchema = z.enum(["home", "away"]);
export const helmetSchema = z.enum(["red", "blue", "white", "yellow"]);

export const matchTeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  subName: z.string(),
  short: z.string(),
  color: z.string(),
  icon: z.string(),
});

export const matchRiderSchema = z.object({
  id: z.string(),
  /** Shirt number, see MatchFormat.shirtNumber (club league: away 1-8, home 9-16. Nation League: home 1-7, away 9-15). */
  number: z.number(),
  firstName: z.string(),
  lastName: z.string(),
  role: z.string(),
  /** Season heat average, shown when choosing a substitute. */
  avgHeat: z.number(),
  /** S T F R C in the UI. */
  skills: z.object({
    strength: z.number(),
    technique: z.number(),
    fighting: z.number(),
    reflex: z.number(),
    condition: z.number(),
  }),
  /** Current form in percent. */
  form: z.number(),
  /** Heats and points (a bonus counts) of this rider in this match so far. Missing before his first heat. */
  matchHeats: z.number().optional(),
  matchPoints: z.number().optional(),
});

export const heatRiderSchema = z.object({
  riderId: z.string(),
  /** Squad number of the slot this rider rides in. */
  number: z.number(),
  firstName: z.string(),
  lastName: z.string(),
  side: sideSchema,
  /** 1-4 = tracks A-D. Helmets stay by gate. Which side rides a gate comes from the heat of the format. */
  gate: z.number().int().min(1).max(4),
  helmet: helmetSchema,
  /** null until the heat is run, and for a heat whose result was set by hand */
  time: z.number().nullable(),
  /** null until the heat is run */
  points: z.number().nullable(),
  /** Bonus point ("2+"), on top of `points`. */
  bonus: z.boolean(),
  /** The rider came in as a substitute. */
  substitution: z.enum(["normal", "tactic"]).optional(),
});

export const heatSchema = z.object({
  number: z.number(),
  /** Winner's time. null until the heat is run, and for a heat set by hand (use homePoints to tell). */
  time: z.number().nullable(),
  homePoints: z.number().nullable(),
  awayPoints: z.number().nullable(),
  /** Running match score after this heat. */
  homeTotal: z.number().nullable(),
  awayTotal: z.number().nullable(),
  riders: z.array(heatRiderSchema),
});

export const matchSchema = z.object({
  id: z.string(),
  matchday: z.number(),
  /** YYYY-MM-DD */
  date: z.string().nullable(),
  time: z.string().nullable(),
  /** live = some heats are run, the match is not over. */
  status: z.enum(["scheduled", "live", "finished"]),
  stadium: z.object({
    name: z.string(),
    city: z.string(),
    /** metres */
    trackLength: z.number(),
    surface: z.string(),
    weather: z.object({ condition: z.enum(["Sunny", "Cloudy", "Rain"]), temp: z.number() }),
  }),
  home: matchTeamSchema,
  away: matchTeamSchema,
  homeScore: z.number().nullable(),
  awayScore: z.number().nullable(),
  /** The riders announced for the match (slots 1..squad size of the format). */
  squads: z.object({ home: z.array(matchRiderSchema), away: z.array(matchRiderSchema) }),
  /** The whole club roster: who can be picked as a substitute. */
  roster: z.object({ home: z.array(matchRiderSchema), away: z.array(matchRiderSchema) }),
  heats: z.array(heatSchema),
  /** Lineup rules of the match's format, for the lineup editor. */
  rules: z.object({
    juniors: z.enum(["slots", "none", "only"]),
    /** Squad slots (1-based) that can come in as a normal substitute. */
    normalSubstituteSlots: z.array(z.number()),
    /** Squad slots that can be a tactical substitute. null = any rider. */
    tacticalSlots: z.array(z.number()).nullable(),
    /** Junior slots and the reserve, see SubstitutionRules.juniorSlots. */
    juniorRules: z
      .object({ slots: z.array(z.number()), reserveSlot: z.number() })
      .optional(),
  }),
});

export type Side = z.infer<typeof sideSchema>;
export type Helmet = z.infer<typeof helmetSchema>;
export type MatchTeam = z.infer<typeof matchTeamSchema>;
export type MatchRider = z.infer<typeof matchRiderSchema>;
export type HeatRider = z.infer<typeof heatRiderSchema>;
export type Heat = z.infer<typeof heatSchema>;
export type Match = z.infer<typeof matchSchema>;
