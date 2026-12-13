import { REGIO_DEFINITION, REGIO_FIXTURES } from "@/sports/speedway/data/season";
import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import { simLuck } from "../sim-config";
import type { MatchAdapter } from "../team-event/adapter";
import { getStoredTeamEvent, removeStoredTeamEvent } from "../team-event/store";
import { regioFixtureId } from "./fixtures";
import { changeRegioRider } from "./lineup";
import { loadRegioResults } from "./load";
import { newStoredRegioMatch, regioEventFixture } from "./setup";
import { regioParticipants } from "./state";

/** A club Regio match: clubs from the schedule, in the final from the group table. */
export function regioAdapter(fixtureId: string): MatchAdapter {
  const fixture = REGIO_FIXTURES.find((item) => item.id === fixtureId);
  if (!fixture) throw new Error(`Unknown match ${fixtureId}`);

  return {
    heatsTotal: getEventFormat(REGIO_DEFINITION.matchFormat).heats.length,
    setupFixture: (stored) => regioEventFixture(fixture, stored.nations),
    create: async (attempt) => {
      const clubIds = regioParticipants(fixture, await loadRegioResults());
      if (!clubIds) {
        throw new Error("The clubs of this match are not known yet: finish the group rounds");
      }
      return newStoredRegioMatch({ fixture, attempt, luck: simLuck(), clubIds });
    },
    guard: async () => {
      if (fixture.round === REGIO_DEFINITION.final.id) return null;
      const finalId = regioFixtureId(fixture.group, REGIO_DEFINITION.final.id);
      const { stored } = await getStoredTeamEvent(finalId);
      if (stored && stored.heats.length > 0) {
        return { ok: false, error: "Cannot change this match: the group final has started" };
      }
      // A final that is only saved (squads picked) is dropped, its clubs may change.
      if (stored) await removeStoredTeamEvent(finalId, false);
      return null;
    },
    changeRider: (stored, team, slot, riderId) =>
      changeRegioRider({ stored, team, slot, riderId, rules: REGIO_DEFINITION.lineup }),
  };
}
