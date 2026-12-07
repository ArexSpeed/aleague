import { z } from "zod";

/**
 * Shape of the season input files in data/season-N/. Paste your own JSON in this shape
 * and run `pnpm dlx tsx scripts/build-fixtures.ts`: it validates everything and builds the calendar.
 */

export const surfaceSchema = z.string();

/** A region = a national team in later stages (8 of them). Riders are called up from its clubs. */
export const regionSchema = z.object({
  id: z.string(),
  name: z.string(),
  short: z.string().length(3),
});

export const clubSchema = z.object({
  id: z.string(),
  name: z.string(),
  subName: z.string(),
  short: z.string().length(3),
  fullName: z.string(),
  city: z.string(),
  color: z.string(),
  icon: z.string(),
  /** Id of a league in competitions.json: east-gold, west-gold, east-silver, west-silver. */
  leagueId: z.string(),
  /** Only when the league has groups in the regular stage (West Silver: "A" / "B"). */
  group: z.string().optional(),
  /** Region the club plays its regional league in. */
  regionId: z.string(),
  stadium: z.object({
    name: z.string(),
    capacity: z.number(),
    trackLength: z.number(),
    surface: surfaceSchema,
  }),
});

/** The riders file as it is delivered (riders.json). */
export const riderSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  age: z.number(),
  strength: z.number(),
  technique: z.number(),
  fighting: z.number(),
  reflex: z.number(),
  condition: z.number(),
  form: z.number(),
  club: z.string(),
  /** Id or short code of a club in clubs.json. */
  clubId: z.string(),
  nation: z.string().optional(),
});

export type RiderRaw = z.infer<typeof riderSchema>;

const mean = (r: RiderRaw) => (r.strength + r.technique + r.fighting + r.reflex + r.condition) / 5;

/**
 * Raw riders -> app riders. Numbers 1..N are given inside each club by skill (best = 1);
 * role comes from age; `clubId` may be the club id or its 3-letter short code.
 */
export function adaptRiders(
  raw: RiderRaw[],
  clubs: { id: string; short: string }[],
): { riders: Rider[]; errors: string[] } {
  const clubByRef = new Map<string, string>();
  for (const club of clubs) {
    clubByRef.set(club.id, club.id);
    clubByRef.set(club.short, club.id);
  }

  const errors: string[] = [];
  const byClub = new Map<string, RiderRaw[]>();
  for (const r of raw) {
    const clubId = clubByRef.get(r.clubId);
    if (!clubId) {
      errors.push(`rider ${r.id} (${r.firstName} ${r.lastName}): unknown clubId "${r.clubId}"`);
      continue;
    }
    byClub.set(clubId, [...(byClub.get(clubId) ?? []), r]);
  }

  const riders: Rider[] = [];
  for (const [clubId, list] of byClub) {
    [...list].forEach((r, i) => {
      riders.push({
        id: String(r.id),
        club: r.club,
        clubId,
        firstName: r.firstName,
        lastName: r.lastName,
        age: r.age,
        strength: r.strength,
        technique: r.technique,
        fighting: r.fighting,
        reflex: r.reflex,
        condition: r.condition,
        form: r.form,
      });
    });
  }
  return { riders, errors };
}

export const fixtureSchema = z.object({
  id: z.string(),
  competitionId: z.string(),
  stage: z.string(),
  group: z.string(),
  /** Matchday inside the competition (continues through stages: West Gold regular 1-22, final 23-32). */
  matchday: z.number(),
  /** Calendar week of the season (1-based). */
  week: z.number(),
  homeId: z.string(),
  awayId: z.string(),
});

export const nationSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string().length(3),
  color: z.string(),
  stadiumName: z.string().nullable().optional(),
  trackLength: z.number().nullable().optional(),
  surface: z.string().nullable().optional(),
});

export type Region = z.infer<typeof regionSchema>;
export type Club = z.infer<typeof clubSchema>;
export type Rider = z.infer<typeof riderSchema>;
export type Fixture = z.infer<typeof fixtureSchema>;
export type Nation = z.infer<typeof nationSchema>;

/** Junior rule of a competition, see SquadRules in engine/v1/squad.ts. */
export const juniorRuleSchema = z.enum(["slots", "none", "only"]);

export const competitionFormatSchema = z.object({
  /** Id in the format registry (engine/v1/formats.ts). */
  format: z.string().default("classic-15"),
  juniors: juniorRuleSchema.default("slots"),
});

/** match-formats.json: the format of each competition tag. Missing data = classic-15 everywhere. */
export const matchFormatsSchema = z.object({
  note: z.string().optional(),
  default: competitionFormatSchema.prefault({}),
  competitions: z.record(z.string(), competitionFormatSchema).default({}),
});

export type CompetitionFormat = z.infer<typeof competitionFormatSchema>;

/** competitions.json: the stages of every club league. Other keys of the file are ignored here. */
const leagueStageSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string(),
    type: z.literal("double-round-robin"),
    groups: z.array(z.object({ id: z.string(), size: z.number() })),
  }),
  z.object({
    id: z.string(),
    type: z.literal("split"),
    from: z.string(),
    /** Which regular season results count in the final groups. */
    carry: z.enum(["all", "head-to-head", "none"]),
    groups: z.array(
      z.object({
        id: z.string(),
        take: z.array(z.object({ group: z.string(), ranks: z.tuple([z.number(), z.number()]) })),
      }),
    ),
  }),
]);

export const leagueSeasonSchema = z.object({
  competitions: z.array(
    z.object({ id: z.string(), level: z.number(), stages: z.array(leagueStageSchema) }),
  ),
  /** Promotion and relegation; `ranks` are places in the whole league. */
  movement: z.array(
    z.object({ from: z.string(), to: z.string(), ranks: z.tuple([z.number(), z.number()]) }),
  ),
  calendar: z.object({ regionalEvery: z.number() }),
});

export type LeagueSeason = z.infer<typeof leagueSeasonSchema>;
