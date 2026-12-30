import {
  isNationCompetition,
  participantOf,
  type Participant,
} from "@/sports/speedway/sim/participants";
import {
  formatOf,
  heatCount,
  heatStarts,
  helmetsOf,
  matchScore,
  overall,
  withTotals,
  type Helmet,
  type MatchFormat,
  type Weather,
} from "@/sports/speedway/engine/v1";
import { formatOfCompetition, squadRulesOf } from "@/sports/speedway/sim/match-format";
import {
  newStoredMatch,
  RIDER_BY_ID,
  setupOf,
  toEngineRider,
  participantRiders,
  type SeasonRider,
} from "@/sports/speedway/sim/match-setup";
import { nationSquadsOf } from "@/sports/speedway/sim/national-squad-store";
import { getRow, readSummaries, type StoredMatch } from "@/sports/speedway/sim/results-store";
import { computeRiderStats, isFinished, type RiderStats } from "@/sports/speedway/sim/stats";
import {
  matchSchema,
  type Heat,
  type HeatRider,
  type Match,
  type MatchRider,
  type Side,
} from "@/sports/speedway/types/match";
import { applyOrders } from "@/sports/speedway/sim/live/orders";
import { readOrders } from "@/sports/speedway/sim/live/store";
import { getFixture, getSchedule } from "./fixtures";

const WEATHER: Record<Weather, Match["stadium"]["weather"]> = {
  sun: { condition: "Sunny", temp: 21 },
  cloud: { condition: "Cloudy", temp: 16 },
  rain: { condition: "Rain", temp: 11 },
};

const roleOf = (age: number, number: number) =>
  age <= 19 ? "Junior U19" : age <= 21 ? "Junior U21" : number === 1 ? "Senior • Leader" : "Senior";

/** Heats and points (a bonus counts, like in the Stats tables) of a rider in this match. */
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

function toMatchRider(
  season: SeasonRider,
  side: Side,
  index: number,
  stats: Map<string, RiderStats>,
  format: MatchFormat,
  stored: StoredMatch,
): MatchRider {
  // Skills set by hand for this match replace the season ones (sim/results-store.ts).
  const rider = { ...season, ...stored.riderOverrides?.[season.id] };
  const tally = matchTally(stored, rider.id);
  return {
    id: rider.id,
    number: format.shirtNumber(side, index + 1),
    firstName: rider.firstName,
    lastName: rider.lastName,
    role: roleOf(rider.age, index + 1),
    avgHeat: stats.get(rider.id)?.avgHeat ?? 0,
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

/**
 * The whole roster of a participant: the squad first (slot order), then the rest by overall rating.
 * A nation lists the riders of its national squad before the rest of the nation.
 */
function rosterOf(
  competitionId: string,
  ref: string,
  squadIds: string[],
  side: Side,
  stats: Map<string, RiderStats>,
  format: MatchFormat,
  stored: StoredMatch,
  nationSquad: readonly string[] = [],
): MatchRider[] {
  const inNationSquad = new Set(nationSquad);
  const rest = participantRiders(competitionId, ref)
    .filter((r) => !squadIds.includes(r.id))
    .sort(
      (a, b) =>
        Number(inNationSquad.has(b.id)) - Number(inNationSquad.has(a.id)) ||
        overall(toEngineRider(b)) - overall(toEngineRider(a)),
    );
  return [...squadIds.map((id) => RIDER_BY_ID.get(id)!), ...rest].map((r, i) =>
    toMatchRider(r, side, i, stats, format, stored),
  );
}

/** Every heat of the format: run ones with their result, the rest as the planned lineup. */
function heatsOf(
  stored: StoredMatch,
  squads: Record<Side, MatchRider[]>,
  roster: Record<Side, MatchRider[]>,
): Heat[] {
  const setup = setupOf(stored);
  const played = withTotals(stored.heats);

  const toStart = (
    side: Side,
    start: { slot: number; substitute?: { rider: { id: string }; kind: "normal" | "tactic" } },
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
      substitution: result?.substitution ?? start.substitute?.kind,
    };
  };

  return Array.from({ length: heatCount(formatOf(setup)) }, (_, index): Heat => {
    const number = index + 1;
    const done = played[index];
    const starts = heatStarts(setup, stored.heats, number);
    // Helmets follow the side (home red / blue, away white / yellow), not the gate.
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

/** Full match: teams, squads, roster and every heat. Built from the stored results, parsed at the boundary. */
export async function getMatch(id: string): Promise<Match | null> {
  const fixture = await getFixture(id);
  if (!fixture) return null;

  const host = participantOf(fixture.competitionId, fixture.homeId);
  const guest = participantOf(fixture.competitionId, fixture.awayId);
  if (!host || !guest) return null;

  // Statistics come from the summaries of all matches; only this match is read whole.
  const summaries = await readSummaries();
  const row = await getRow(id);
  const nationSquads = await nationSquadsOf(fixture.competitionId, [
    fixture.homeId,
    fixture.awayId,
  ]);
  const stored =
    row.data ??
    newStoredMatch(
      id,
      row.attempt,
      { homeId: fixture.homeId, awayId: fixture.awayId },
      nationSquads,
    );
  // In Auto the owner's pending orders are shown as if already made (not saved here).
  if ((await getSchedule()).get(id)?.mode === "auto") {
    try {
      applyOrders(stored, await readOrders(id), true);
    } catch (error) {
      console.error("readOrders failed", error);
    }
  }
  const format = formatOfCompetition(fixture.competitionId);
  // A nation's riders are counted by the competition's tag (nation-league and nation-junior never mix, as in Cup).
  const stats = computeRiderStats(
    summaries,
    isNationCompetition(fixture.competitionId)
      ? (f) => f.competitionId === fixture.competitionId
      : undefined,
  );

  const roster = {
    home: rosterOf(
      fixture.competitionId,
      fixture.homeId,
      stored.squads.home,
      "home",
      stats,
      format,
      stored,
      nationSquads[fixture.homeId],
    ),
    away: rosterOf(
      fixture.competitionId,
      fixture.awayId,
      stored.squads.away,
      "away",
      stats,
      format,
      stored,
      nationSquads[fixture.awayId],
    ),
  };
  const squads = {
    home: roster.home.slice(0, format.squadSize),
    away: roster.away.slice(0, format.squadSize),
  };
  const score = stored.heats.length > 0 ? matchScore(stored.heats) : null;
  const team = (p: Participant) => ({
    id: p.id,
    name: p.name,
    subName: p.subName,
    short: p.short,
    color: p.color,
    icon: p.icon,
  });

  return matchSchema.parse({
    id: fixture.id,
    matchday: fixture.matchday,
    date: fixture.date || null,
    time: fixture.time || null,
    status: isFinished(stored) ? "finished" : stored.heats.length > 0 ? "live" : "scheduled",
    stadium: {
      name: host.stadium.name,
      city: host.stadium.city,
      trackLength: host.stadium.trackLength,
      surface: host.stadium.surface,
      weather: WEATHER[stored.weather],
    },
    home: team(host),
    away: team(guest),
    homeScore: score?.home ?? null,
    awayScore: score?.away ?? null,
    squads,
    roster,
    heats: heatsOf(stored, squads, roster),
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
