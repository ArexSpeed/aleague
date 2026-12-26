import { createRng, ENGINE_VERSION, rollWeather } from "@/sports/speedway/engine/v1";
import { eventSquadSize, getEventFormat } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent } from "../../types/team-event";
import type { TournamentDef } from "../../types/tournaments";
import { clubRiders, rotatedOverall, toEngineRider } from "../match-setup";
import { drawTeamOrder, eventSeed } from "../team-event/setup";

/** The best ranked club of the match rides at home. */
export const tournamentHost = (clubIds: readonly string[], ranking: readonly string[]) =>
  [...clubIds].sort((a, b) => ranking.indexOf(a) - ranking.indexOf(b))[0]!;

/** What the event engine needs to know about a tournament match. */
export const tournamentEventFixture = (def: TournamentDef, fixtureId: string, host: string) => ({
  id: fixtureId,
  competitionId: def.competition,
  matchFormat: def.matchFormat!,
  host,
});

/** A match that has not started: seed, weather, letters and squads (best riders) are fixed here. Not saved. */
export function newStoredTournamentMatch(input: {
  fixtureId: string;
  matchFormat: string;
  attempt: number;
  luck: number;
  clubIds: readonly string[];
}): StoredTeamEvent {
  const { fixtureId, matchFormat, attempt, luck, clubIds } = input;
  const size = eventSquadSize(getEventFormat(matchFormat));
  const seed = eventSeed(fixtureId, attempt);
  const order = drawTeamOrder(clubIds, seed);

  const score = rotatedOverall(seed);
  const squads = order.map((clubId) => {
    const ids = clubRiders(clubId)
      .map(toEngineRider)
      .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
      .slice(0, size)
      .map((rider) => rider.id);
    if (ids.length < size) throw new Error(`${clubId} needs ${size} riders for ${fixtureId}`);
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
