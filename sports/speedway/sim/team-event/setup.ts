import { NATION_EVENT_FIXTURES } from "@/sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import {
  createRng,
  ENGINE_VERSION,
  rollDayForm,
  rollWeather,
  surfaceOf,
} from "@/sports/speedway/engine/v1";
import { eventSquadSize, getEventFormat, type EventSetup } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent, TeamEventFixture } from "@/sports/speedway/types/team-event";
import { RIDER_BY_ID, toEngineRider } from "../match-setup";
import { matchSeed } from "../match-seed";
import { participantOf } from "../participants";
import { seasonMap } from "@/sports/speedway/data/current-season";

/**
 * Pure rules of a stored multi-nation match: who rides, in which order, with which conditions.
 * No I/O here: saving lives in store.ts. scripts/check-event-setup.ts tests this file.
 */

export const TEAM_EVENT_FIXTURE_BY_ID = seasonMap(() =>
  NATION_EVENT_FIXTURES.map((f) => [f.id, f]),
);

/**
 * Id of a match in the results table. The "event-" prefix must match EVENT_PREFIX in results-store.ts,
 * which keeps these rows out of the two-sided match results.
 */
export const eventRecordId = (fixtureId: string) => `event-${fixtureId}`;

/** Seed of a match; a reset (attempt) gives a different match, like in newStoredMatch. */
export const eventSeed = (
  fixtureId: string,
  attempt: number,
  seasonId: string = CURRENT_SEASON_ID,
) => matchSeed(seasonId, fixtureId, attempt);

/** Nations of a match that are already decided (seeded stages); null while a place waits for an earlier match. */
export function knownNations(fixture: TeamEventFixture): string[] | null {
  const nations: string[] = [];
  for (const slot of fixture.slots) {
    if (!("nation" in slot)) return null;
    nations.push(slot.nation);
  }
  return nations;
}

/**
 * Draws the letters (fours) or pair numbers (pairs). The result is in team order: index 0 = team A / pair 1.
 * The same nations and seed always give the same order, whatever order the nations come in.
 */
export function drawTeamOrder(nations: readonly string[], seed: string): string[] {
  const rng = createRng(`${seed}:order`);
  const order = [...nations].sort();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

export type NewTeamEventInput = {
  fixture: TeamEventFixture;
  /** Counter kept by the results table: a reset changes it, so the next run is a different match. */
  attempt: number;
  luck: number;
  /** Nations of the match, in any order (the order is drawn here). */
  nations: readonly string[];
  /** National squads (rider ids, best first) by nation code; the first starters + 1 riders play. */
  nationSquads: Readonly<Record<string, readonly string[]>>;
};

/** A match that has not started: seed, weather, letters and squads are fixed here. Not saved. */
export function newStoredTeamEvent(input: NewTeamEventInput): StoredTeamEvent {
  const { fixture, attempt, luck, nations, nationSquads } = input;
  const format = getEventFormat(fixture.matchFormat);
  if (nations.length !== format.teams || new Set(nations).size !== nations.length) {
    throw new Error(`${fixture.id} needs ${format.teams} different nations`);
  }

  const seed = eventSeed(fixture.id, attempt);
  const order = drawTeamOrder(nations, seed);
  const size = eventSquadSize(format);
  const squads = order.map((code) => {
    const ids = [...(nationSquads[code] ?? [])].slice(0, size);
    if (ids.length < size) throw new Error(`${code} needs ${size} riders for ${fixture.id}`);
    return ids;
  });

  return {
    seed,
    engine: ENGINE_VERSION,
    luck,
    weather: rollWeather(createRng(`${seed}:weather`)),
    nations: order,
    squads,
    heats: [],
  };
}

/** Engine input of a stored match: riders by team and slot, conditions of the host's track. */
export function eventSetupOf(
  stored: StoredTeamEvent,
  // Also a club Regio match (sim/regio/setup.ts): there the host and the squads are clubs.
  fixture: Pick<TeamEventFixture, "id" | "matchFormat" | "host"> & { competitionId: string },
): EventSetup {
  const format = getEventFormat(fixture.matchFormat);
  if (stored.squads.length !== format.teams) {
    throw new Error(`${fixture.id}: stored squads do not fit ${format.id}`);
  }
  const host = participantOf(fixture.competitionId, fixture.host);
  if (!host) throw new Error(`Unknown host ${fixture.host} in ${fixture.id}`);

  const teams = stored.squads.map((ids) =>
    ids.map((id) => {
      const rider = RIDER_BY_ID.get(id);
      if (!rider) throw new Error(`Unknown rider ${id}`);
      // The form of the day is hidden: only the engine reads it.
      return { ...toEngineRider(rider), dayForm: rollDayForm(stored.seed, id) };
    }),
  );
  const engineRiderOf = (id: string) => teams.flat().find((rider) => rider.id === id);

  const substitutions: NonNullable<EventSetup["substitutions"]> = {};
  for (const [heat, byGate] of Object.entries(stored.substitutions ?? {})) {
    for (const [gate, sub] of Object.entries(byGate)) {
      const rider = engineRiderOf(sub.riderId);
      if (!rider) throw new Error(`${fixture.id}: substitute ${sub.riderId} is not in a squad`);
      (substitutions[Number(heat)] ??= {})[Number(gate)] = { rider, kind: sub.kind };
    }
  }

  return {
    seed: stored.seed,
    luck: stored.luck,
    format,
    conditions: {
      trackLength: host.stadium.trackLength,
      surface: surfaceOf(host.stadium.surface),
      weather: stored.weather,
    },
    teams,
    substitutions,
  };
}
