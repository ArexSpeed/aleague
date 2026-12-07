import type { Fixture, LeagueSeason } from "../../data/schema";
import { doubleRoundRobin, mergeGroups, weekOf } from "../schedule";

/** A place in a final group before the clubs are known: "champions:1" ... "champions:6". */
export type Slots = { home: string; away: string };

export const slotId = (groupId: string, place: number) => `${groupId}:${place}`;

/**
 * Fixtures of every `split` stage. They have no clubs (homeId and awayId are empty, like in the cup):
 * `slots` says which places of the final group meet, sim/league/resolve.ts turns them into clubs.
 */
export function generateLeagueFinalFixtures(
  season: LeagueSeason,
  regular: readonly Fixture[],
): { fixtures: Fixture[]; slots: Map<string, Slots> } {
  const fixtures: Fixture[] = [];
  const slots = new Map<string, Slots>();

  for (const league of season.competitions) {
    for (const stage of league.stages) {
      if (stage.type !== "split") continue;

      const played = regular.filter((f) => f.competitionId === league.id && f.stage === stage.from);
      const lastRound = Math.max(0, ...played.map((f) => f.matchday));

      const groups = stage.groups.map((group) => {
        const size = group.take.reduce((sum, { ranks: [from, to] }) => sum + to - from + 1, 0);
        const places = Array.from({ length: size }, (_, i) => slotId(group.id, i + 1));
        return doubleRoundRobin(places).map((round) =>
          round.map((pairing) => ({ ...pairing, group: group.id })),
        );
      });

      mergeGroups(groups).forEach((round, index) => {
        const matchday = lastRound + index + 1;
        (round as (Slots & { group: string })[]).forEach(({ home, away, group }, i) => {
          const id = `${league.id}-${stage.id}-${String(matchday).padStart(2, "0")}-${i + 1}`;
          slots.set(id, { home, away });
          fixtures.push({
            id,
            competitionId: league.id,
            stage: stage.id,
            group,
            matchday,
            week: weekOf("league", matchday, season.calendar.regionalEvery),
            homeId: "",
            awayId: "",
          });
        });
      });
    }
  }

  return { fixtures, slots };
}
