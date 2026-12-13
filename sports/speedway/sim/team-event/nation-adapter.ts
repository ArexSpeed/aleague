import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import { nationSquadsOf } from "../national-squad-store";
import { simLuck } from "../sim-config";
import type { MatchAdapter } from "./adapter";
import { loadResolveInput } from "./context";
import { changeEventRider } from "./lineup";
import { idleDependents, lockedReason, resolveNations } from "./resolve";
import { newStoredTeamEvent, TEAM_EVENT_FIXTURE_BY_ID } from "./setup";
import { removeStoredTeamEvent } from "./store";

/** Nation Fours and Pairs: nations from the seeding or from the places of earlier matches (resolve.ts). */
export function nationAdapter(fixtureId: string): MatchAdapter {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(fixtureId);
  if (!fixture) throw new Error(`Unknown match ${fixtureId}`);

  return {
    heatsTotal: getEventFormat(fixture.matchFormat).heats.length,
    setupFixture: () => fixture,
    create: async (attempt) => {
      const nations = resolveNations(await loadResolveInput(fixture.competitionId), fixture);
      if (!nations) {
        throw new Error("The nations of this match are not known yet: finish the earlier matches");
      }
      return newStoredTeamEvent({
        fixture,
        attempt,
        luck: simLuck(),
        nations,
        nationSquads: await nationSquadsOf(fixture.competitionId, nations),
      });
    },
    guard: async () => {
      const input = await loadResolveInput(fixture.competitionId);
      const reason = lockedReason(input, fixture);
      if (reason) return { ok: false, error: `Cannot change this match: ${reason}` };
      for (const id of idleDependents(input, fixture)) await removeStoredTeamEvent(id, false);
      return null;
    },
    changeRider: (stored, team, slot, riderId) =>
      changeEventRider({ fixture, stored, team, slot, riderId }),
  };
}
