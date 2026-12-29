import { z } from "zod";

import { clubSchema, nationSchema, riderSchema } from "@/sports/speedway/data/schema";
import { SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import {
  formatOf,
  heatCount,
  heatStarts,
  helmetsOf,
  matchScore,
  overall,
  rollDayForm,
  surfaceOf,
  withTotals,
  type EngineRider,
  type Helmet,
  type MatchFormat,
  type MatchSetup,
  type Weather,
} from "@/sports/speedway/engine/v1";
import { parseHistoryMatchId, seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { formatOfCompetition, squadRulesOf } from "@/sports/speedway/sim/match-format";
import type { MatchSummary } from "@/sports/speedway/sim/match-summary";
import { getRow, readSummaries, type StoredMatch } from "@/sports/speedway/sim/results-store";
import {
  matchSchema,
  type Heat,
  type HeatRider,
  type Match,
  type MatchRider,
  type Side,
} from "@/sports/speedway/types/match";
import { getHistoryCupFixture, getHistoryNationFixture } from "./competition-history";
import { getHistoryFixture } from "./league-history";
import { getSeasonRiders } from "./history-store";

/**
 * A match of a finished season, opened from the History tab (id `s1-west-gold-regular-01-1`, see
 * sim/history-match-id.ts). It is only read: the saved match comes from the database rows of that
 * season, riders, clubs and stadiums from that season's files, not from the current season.
 * Same shape as getMatch (api/match.ts), so the match page shows it unchanged.
 */

type RiderRaw = z.infer<typeof riderSchema>;
type ClubRaw = z.infer<typeof clubSchema>;

/** Who plays a match of a finished season: a club or (Nation competitions) a nation, with its track and riders. */
type Participant = {
  team: Match["home"];
  stadium: { name: string; city: string; trackLength: number; surface: string };
  riders: RiderRaw[];
};

type SeasonWorld = {
  clubOf: (ref: string) => ClubRaw | undefined;
  nationOf: (code: string) => z.infer<typeof nationSchema> | undefined;
  riderById: Map<string, RiderRaw>;
  ridersOfClub: (clubId: string) => RiderRaw[];
};

const worlds = new WeakMap<object, SeasonWorld>();

// Nations without a track of their own ride on this one (same as NATION_DEFAULT_TRACK in sim/participants.ts).
const NATION_TRACK = { trackLength: 310, surface: "Medium" } as const;

function participantOf(world: SeasonWorld, competitionId: string, ref: string): Participant | null {
  if (competitionId.startsWith("nation-")) {
    const nation = world.nationOf(ref);
    if (!nation) return null;
    return {
      team: {
        id: nation.code,
        name: nation.name,
        subName: "",
        short: nation.code,
        color: nation.color,
        icon: nation.code,
      },
      stadium: {
        name: nation.stadiumName ?? `${nation.name} National Stadium`,
        city: nation.name,
        trackLength: nation.trackLength ?? NATION_TRACK.trackLength,
        surface: nation.surface ?? NATION_TRACK.surface,
      },
      riders: [...world.riderById.values()].filter((rider) => rider.nation === nation.code),
    };
  }
  const club = world.clubOf(ref);
  if (!club) return null;
  return {
    team: {
      id: club.id,
      name: club.name,
      subName: club.subName,
      short: club.short,
      color: club.color,
      icon: club.icon,
    },
    stadium: {
      name: club.stadium.name,
      city: club.city,
      trackLength: club.stadium.trackLength,
      surface: club.stadium.surface,
    },
    riders: world.ridersOfClub(club.id),
  };
}

/** Clubs and riders as the season's files have them (season 1: at the start of the season). */
async function worldOf(seasonId: SeasonId): Promise<SeasonWorld> {
  const files = SEASON_FILES[seasonId];
  // Keyed by the list of riders: it is new after the season was closed again.
  const raw = await getSeasonRiders(seasonId, z.array(riderSchema).parse(files.riders));
  const cached = worlds.get(raw);
  if (cached) return cached;
  const clubs = z.array(clubSchema).parse(files.clubs);
  const riders = raw;
  const nations = z.array(nationSchema).parse(files.nations);
  // Riders reference their club by id or by 3-letter short code.
  const byRef = new Map(
    clubs.flatMap((club): [string, ClubRaw][] => [
      [club.id, club],
      [club.short, club],
    ]),
  );
  const world: SeasonWorld = {
    clubOf: (ref) => byRef.get(ref),
    nationOf: (code) => nations.find((nation) => nation.code === code),
    riderById: new Map(riders.map((rider) => [rider.id, rider])),
    ridersOfClub: (clubId) => riders.filter((rider) => byRef.get(rider.clubId)?.id === clubId),
  };
  worlds.set(raw, world);
  return world;
}

const WEATHER: Record<Weather, Match["stadium"]["weather"]> = {
  sun: { condition: "Sunny", temp: 21 },
  cloud: { condition: "Cloudy", temp: 16 },
  rain: { condition: "Rain", temp: 11 },
};

const roleOf = (age: number, number: number) =>
  age <= 19 ? "Junior U19" : age <= 21 ? "Junior U21" : number === 1 ? "Senior • Leader" : "Senior";

const toEngineRider = (r: RiderRaw): EngineRider => ({
  id: r.id,
  strength: r.strength,
  technique: r.technique,
  fighting: r.fighting,
  reflex: r.reflex,
  condition: r.condition,
  form: r.form,
});

/** Engine input of a stored match (for who starts a heat), same as setupOf in sim/match-setup.ts. */
function setupOf(
  stored: StoredMatch,
  world: SeasonWorld,
  host: Participant,
  format: MatchFormat,
): MatchSetup {
  const withDayForm = (rider: RiderRaw): EngineRider => ({
    ...toEngineRider(rider),
    ...stored.riderOverrides?.[rider.id],
    dayForm: rollDayForm(stored.seed, rider.id),
  });
  const riders = (ids: string[]) => ids.map((id) => withDayForm(world.riderById.get(id)!));

  return {
    seed: stored.seed,
    luck: stored.luck,
    format,
    conditions: {
      trackLength: host.stadium.trackLength,
      surface: surfaceOf(host.stadium.surface),
      weather: stored.weather,
    },
    home: riders(stored.squads.home),
    away: riders(stored.squads.away),
    substitutions: Object.fromEntries(
      Object.entries(stored.substitutions ?? {}).map(([heat, byGate]) => [
        heat,
        Object.fromEntries(
          Object.entries(byGate).map(([gate, s]) => [
            gate,
            { kind: s.kind, rider: withDayForm(world.riderById.get(s.riderId)!) },
          ]),
        ),
      ]),
    ),
  };
}

/** Heats and points (a bonus counts) of a rider in this match. */
function matchTally(stored: StoredMatch, riderId: string) {
  let heats = 0;
  let points = 0;
  for (const heat of stored.heats) {
    for (const r of heat.riders) {
      if (r.riderId !== riderId) continue;
      heats += 1;
      points += r.points + (r.bonus ? 1 : 0);
    }
  }
  return { heats, points };
}

/** Season heat average of every rider, from the summaries of the season's league matches. */
function avgHeatByRider(
  summaries: Record<string, MatchSummary>,
  counts: (fixtureId: string) => boolean,
): Map<string, number> {
  const total = new Map<string, { heats: number; points: number }>();
  for (const [fixtureId, summary] of Object.entries(summaries)) {
    if (!counts(fixtureId)) continue;
    for (const line of summary.riders) {
      const sum = total.get(line.id) ?? { heats: 0, points: 0 };
      sum.heats += line.heats;
      sum.points += line.points + line.bonus;
      total.set(line.id, sum);
    }
  }
  return new Map(
    [...total].map(([id, sum]) => [
      id,
      sum.heats ? Math.round((sum.points / sum.heats) * 100) / 100 : 0,
    ]),
  );
}

function toMatchRider(
  raw: RiderRaw,
  side: Side,
  index: number,
  avg: Map<string, number>,
  format: MatchFormat,
  stored: StoredMatch,
): MatchRider {
  const rider = { ...raw, ...stored.riderOverrides?.[raw.id] };
  const tally = matchTally(stored, rider.id);
  return {
    id: rider.id,
    number: format.shirtNumber(side, index + 1),
    firstName: rider.firstName,
    lastName: rider.lastName,
    role: roleOf(rider.age, index + 1),
    avgHeat: avg.get(rider.id) ?? 0,
    skills: {
      strength: rider.strength,
      technique: rider.technique,
      fighting: rider.fighting,
      reflex: rider.reflex,
      condition: rider.condition,
    },
    form: rider.form,
    ...(tally.heats > 0 ? { matchHeats: tally.heats, matchPoints: tally.points } : {}),
  };
}

function heatsOf(
  stored: StoredMatch,
  setup: MatchSetup,
  squads: Record<Side, MatchRider[]>,
  roster: Record<Side, MatchRider[]>,
): Heat[] {
  const played = withTotals(stored.heats);

  const toStart = (
    side: Side,
    start: { slot: number; substitute?: { rider: { id: string } } },
    gate: number,
    helmet: Helmet,
    result?: (typeof played)[number]["riders"][number],
  ): HeatRider => {
    const actualRider =
      (result ? roster[side].find((rider) => rider.id === result.riderId) : null) ??
      (start.substitute
        ? roster[side].find((rider) => rider.id === start.substitute!.rider.id)
        : null) ??
      squads[side][start.slot - 1]!;

    return {
      riderId: actualRider.id,
      number: actualRider.number,
      firstName: actualRider.firstName,
      lastName: actualRider.lastName,
      side,
      gate,
      helmet,
      time: result?.time ?? null,
      points: result?.points ?? null,
      bonus: result?.bonus ?? false,
    };
  };

  return Array.from({ length: heatCount(formatOf(setup)) }, (_, index): Heat => {
    const number = index + 1;
    const done = played[index];
    const starts = heatStarts(setup, stored.heats, number);
    const helmets = helmetsOf(starts.map((s) => s.side));
    const riders = starts.map((s, i) => {
      const result = done?.riders.find((r) => r.gate === i + 1);
      return toStart(s.side, s, i + 1, helmets[i]!, result);
    });

    return {
      number,
      time: done?.time ?? null,
      homePoints: done?.homePoints ?? null,
      awayPoints: done?.awayPoints ?? null,
      homeTotal: done?.homeTotal ?? null,
      awayTotal: done?.awayTotal ?? null,
      riders,
    };
  });
}

/** Full match of a finished season by its history id (`s1-<fixture id>`); null when it does not exist. */
export async function getHistoryMatch(historyId: string): Promise<Match | null> {
  const ref = parseHistoryMatchId(historyId);
  if (!ref) return null;
  const fixture =
    (await getHistoryFixture(ref.season, ref.fixtureId)) ??
    (await getHistoryCupFixture(ref.season, ref.fixtureId)) ??
    (await getHistoryNationFixture(ref.season, ref.fixtureId));
  if (!fixture) return null;

  const seasonId = seasonIdOf(ref.season) as SeasonId;
  if (!(seasonId in SEASON_FILES)) return null;
  const world = await worldOf(seasonId);
  const host = participantOf(world, fixture.competitionId, fixture.homeId);
  const guest = participantOf(world, fixture.competitionId, fixture.awayId);
  if (!host || !guest) return null;

  const row = await getRow(ref.fixtureId, seasonId);
  const stored = row.data;
  if (!stored) return null;

  const summaries = await readSummaries(seasonId);
  // A nation's heat average counts its own competition only (Nation League and Junior never mix).
  const avg = avgHeatByRider(
    summaries,
    fixture.competitionId.startsWith("nation-")
      ? (fixtureId) => fixtureId.startsWith(`${fixture.competitionId}-`)
      : (fixtureId) => /^(east|west)-(gold|silver)-/.test(fixtureId),
  );
  const format = formatOfCompetition(fixture.competitionId);
  const setup = setupOf(stored, world, host, format);

  const rosterOf = (club: Participant, squadIds: string[], side: Side): MatchRider[] => {
    const rest = club.riders
      .filter((r) => !squadIds.includes(r.id))
      .sort((a, b) => overall(toEngineRider(b)) - overall(toEngineRider(a)));
    return [...squadIds.map((id) => world.riderById.get(id)!), ...rest].map((r, i) =>
      toMatchRider(r, side, i, avg, format, stored),
    );
  };
  const roster = {
    home: rosterOf(host, stored.squads.home, "home"),
    away: rosterOf(guest, stored.squads.away, "away"),
  };
  const squads = {
    home: roster.home.slice(0, format.squadSize),
    away: roster.away.slice(0, format.squadSize),
  };
  const score = stored.heats.length > 0 ? matchScore(stored.heats) : null;
  return matchSchema.parse({
    id: historyId,
    matchday: fixture.matchday,
    // The history file keeps no dates.
    date: null,
    time: null,
    status: stored.heats.length >= heatCount(format) ? "finished" : "live",
    stadium: {
      name: host.stadium.name,
      city: host.stadium.city,
      trackLength: host.stadium.trackLength,
      surface: host.stadium.surface,
      weather: WEATHER[stored.weather],
    },
    home: host.team,
    away: guest.team,
    homeScore: score?.home ?? null,
    awayScore: score?.away ?? null,
    squads,
    roster,
    heats: heatsOf(stored, setup, squads, roster),
    rules: {
      juniors: squadRulesOf(fixture.competitionId).juniors,
      normalSubstituteSlots: [...format.normalSubstituteSlots],
      tacticalSlots: format.substitutions ? [...format.tacticalSlots] : null,
      juniorRules: format.substitutions
        ? {
            slots: [...format.substitutions.juniorSlots],
            reserveSlot: format.substitutions.reserveSlot,
          }
        : undefined,
    },
  });
}
