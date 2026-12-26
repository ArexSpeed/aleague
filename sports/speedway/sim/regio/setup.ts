import { REGIO_DEFINITION } from "@/sports/speedway/data/season";
import { createRng, ENGINE_VERSION, rollWeather } from "@/sports/speedway/engine/v1";
import type { RegioFixture } from "../../types/regio";
import type { StoredTeamEvent } from "../../types/team-event";
import { clubRiders, rotatedOverall, toEngineRider } from "../match-setup";
import { eventSeed } from "../team-event/setup";
import { pickRegioSquad } from "./lineup";

/** What the event engine needs to know about a Regio match; the host is the first club. */
export const regioEventFixture = (fixture: RegioFixture, clubIds: readonly string[]) => ({
  id: fixture.id,
  competitionId: fixture.competition,
  matchFormat: REGIO_DEFINITION.matchFormat,
  host: clubIds[0]!,
});

/** A match that has not started: seed, weather, clubs and squads are fixed here. Not saved. */
export function newStoredRegioMatch(input: {
  fixture: RegioFixture;
  attempt: number;
  luck: number;
  /** [host, guest 1, guest 2, guest 3] = teams I-IV, no draw. */
  clubIds: readonly string[];
}): StoredTeamEvent {
  const { fixture, attempt, luck, clubIds } = input;
  const seed = eventSeed(fixture.id, attempt);

  return {
    seed,
    engine: ENGINE_VERSION,
    luck,
    weather: rollWeather(createRng(`${seed}:weather`)),
    nations: [...clubIds],
    squads: clubIds.map((clubId) =>
      pickRegioSquad(
        clubRiders(clubId).map((r) => ({ ...toEngineRider(r), age: r.age })),
        REGIO_DEFINITION.lineup,
        rotatedOverall(seed),
      ),
    ),
    heats: [],
  };
}
