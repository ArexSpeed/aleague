import type { StoredTeamEvent } from "../../types/team-event";
import type { RegioFixture } from "../../types/regio";
import type { RegioHeatClub, RegioMatchResult } from "./match-result";

/**
 * A stored match as the Regio table needs it, or null while not every heat is ridden. In a Regio record
 * `nations` holds the club ids in the order of the teams: host, guest 1, guest 2, guest 3. Pure.
 */
export function toRegioResult(
  fixture: Pick<RegioFixture, "id" | "group" | "round">,
  stored: StoredTeamEvent,
  heatsTotal: number,
): RegioMatchResult | null {
  if (stored.heats.length < heatsTotal) return null;

  return {
    fixtureId: fixture.id,
    group: fixture.group,
    round: fixture.round,
    participants: stored.nations,
    heats: stored.heats.map((heat) => {
      const [a, b] = [...new Set(heat.riders.map((r) => r.team))].map((team): RegioHeatClub => ({
        clubId: stored.nations[team]!,
        points: heat.teamPoints[team]!,
        firstPlaces: heat.riders.filter((r) => r.team === team && r.position === 1).length,
      }));
      return { clubs: [a!, b!] };
    }),
  };
}
