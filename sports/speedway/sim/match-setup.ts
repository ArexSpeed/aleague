import { CLUB_BY_REF, MATCH_FIXTURES, RIDERS, RIDER_BY_ID } from "@/sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import {
  createRng,
  ENGINE_VERSION,
  overall,
  pickSquad,
  rollDayForm,
  rollWeather,
  SQUAD_ROTATION,
  surfaceOf,
  type EngineRider,
  type MatchSetup,
} from "@/sports/speedway/engine/v1";
import { simLuck } from "./sim-config";
import type { StoredMatch } from "./results-store";
import { autoPickSquad, squadKindOf } from "./national-squad";
import { participantOf } from "./participants";
import { formatOfCompetition, squadRulesOf } from "./match-format";
import { matchSeed } from "./match-seed";
import { seasonMap } from "@/sports/speedway/data/current-season";

/** Overall rating moved a little by the match seed, so close riders take turns in the default squads. */
export const rotatedOverall = (seed?: string) => (rider: EngineRider) => {
  if (!seed) return overall(rider);
  const roll = createRng(`${seed}:squad:${rider.id}`)();
  return overall(rider) * (1 + SQUAD_ROTATION * (2 * roll - 1));
};

export type SeasonRider = (typeof RIDERS)[number];

export { RIDER_BY_ID };
export const FIXTURE_BY_ID = seasonMap(() => MATCH_FIXTURES.map((f) => [f.id, f]));

export const toEngineRider = (r: SeasonRider): EngineRider => ({
  id: r.id,
  strength: r.strength,
  technique: r.technique,
  fighting: r.fighting,
  reflex: r.reflex,
  condition: r.condition,
  form: r.form,
});

export const clubRiders = (clubId: string) =>
  RIDERS.filter((r) => CLUB_BY_REF.get(r.clubId)?.id === clubId);

export const nationRiders = (code: string) => RIDERS.filter((r) => r.nation === code);

/** Riders of a match participant: a club's own, or a nation's by `rider.nation`. */
export function participantRiders(competitionId: string, ref: string) {
  const participant = participantOf(competitionId, ref);
  if (!participant) throw new Error(`Unknown participant "${ref}" in ${competitionId}`);
  return participant.kind === "nation" ? nationRiders(participant.id) : clubRiders(participant.id);
}

/** Saved national squads (rider ids) by nation code. A nation missing from the map plays with its automatic squad. */
export type NationSquads = Record<string, readonly string[]>;

/** The 10 riders a nation fields in a competition: its saved squad, otherwise the automatic pick. */
export const nationSquadRiders = (
  competitionId: string,
  code: string,
  nationSquads?: NationSquads,
) =>
  (nationSquads?.[code] ?? autoPickSquad(code, squadKindOf(competitionId))).map((id) =>
    RIDER_BY_ID.get(id)!,
  );

/**
 * Default squad: rider ids by slot. The size and the junior rule come from the competition's match format.
 * A club picks from all its riders, a nation only from its national squad of 10 (the junior one in Nation Junior).
 */
export function defaultSquadIds(
  competitionId: string,
  ref: string,
  nationSquads?: NationSquads,
  seed?: string,
) {
  const participant = participantOf(competitionId, ref);
  if (!participant) throw new Error(`Unknown participant "${ref}" in ${competitionId}`);
  const pool =
    participant.kind === "nation"
      ? nationSquadRiders(competitionId, participant.id, nationSquads)
      : clubRiders(participant.id);
  return pickSquad(
    pool.map((r) => ({ ...toEngineRider(r), age: r.age })),
    squadRulesOf(competitionId),
    rotatedOverall(seed),
  ).map((r) => r.id);
}

export type MatchClubs = { homeId: string; awayId: string };

/** The clubs of a stored match: the ones fixed at its start (cup), otherwise the fixture's own. */
export function clubsOfMatch(
  stored: Pick<StoredMatch, "fixtureId" | "homeId" | "awayId">,
): MatchClubs {
  if (stored.homeId && stored.awayId) return { homeId: stored.homeId, awayId: stored.awayId };
  const fixture = FIXTURE_BY_ID.get(stored.fixtureId);
  if (!fixture) throw new Error(`Unknown fixture ${stored.fixtureId}`);
  return { homeId: fixture.homeId, awayId: fixture.awayId };
}

/** A match that has not been started: seed, weather and squads are fixed here. Not saved. */
export function newStoredMatch(
  fixtureId: string,
  attempt: number,
  drawn?: MatchClubs,
  nationSquads?: NationSquads,
): StoredMatch {
  const fixture = FIXTURE_BY_ID.get(fixtureId);
  if (!fixture) throw new Error(`Unknown fixture ${fixtureId}`);

  // Cup fixtures have no clubs of their own: the draw gives them, and the match keeps them.
  const fromDraw = !fixture.homeId || !fixture.awayId;
  const { homeId, awayId } = drawn ?? { homeId: fixture.homeId, awayId: fixture.awayId };
  if (!homeId || !awayId)
    throw new Error(`Fixture ${fixtureId} has no participants yet (waiting for the draw)`);

  const seed = matchSeed(CURRENT_SEASON_ID, fixtureId, attempt);
  return {
    fixtureId,
    engine: ENGINE_VERSION,
    seed,
    luck: simLuck(),
    weather: rollWeather(createRng(`${seed}:weather`)),
    ...(fromDraw ? { homeId, awayId } : {}),
    squads: {
      home: defaultSquadIds(fixture.competitionId, homeId, nationSquads, seed),
      away: defaultSquadIds(fixture.competitionId, awayId, nationSquads, seed),
    },
    heats: [],
  };
}

/** Engine input for a stored match: riders by id, stadium conditions of the home club. */
export function setupOf(stored: StoredMatch): MatchSetup {
  const fixture = FIXTURE_BY_ID.get(stored.fixtureId);
  if (!fixture) throw new Error(`Unknown fixture ${stored.fixtureId}`);
  const host = participantOf(fixture.competitionId, clubsOfMatch(stored).homeId);
  if (!host) throw new Error(`Unknown home participant in ${stored.fixtureId}`);
  const stadium = host.stadium;
  // The form of the day is hidden: only the engine reads it, it never reaches the API or the UI.
  const withDayForm = (rider: SeasonRider): EngineRider => ({
    ...toEngineRider(rider),
    ...stored.riderOverrides?.[rider.id],
    dayForm: rollDayForm(stored.seed, rider.id),
  });
  const riders = (ids: string[]) => ids.map((id) => withDayForm(RIDER_BY_ID.get(id)!));

  return {
    seed: stored.seed,
    luck: stored.luck,
    format: formatOfCompetition(fixture.competitionId),
    conditions: {
      trackLength: stadium.trackLength,
      surface: surfaceOf(stadium.surface),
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
            { kind: s.kind, rider: withDayForm(RIDER_BY_ID.get(s.riderId)!) },
          ]),
        ),
      ]),
    ),
  };
}
