import type { StoredTeamEvent } from "../../types/team-event";
import type { TournamentDef } from "../../types/tournaments";
import { getDeterministicDefaultClubOrder, getTemporaryClubRanking } from "../club-ranking";
import type { StoredMatch } from "../results-store";
import { drawGroups } from "../tournaments";
import { roundSeed, tournamentFixtureId } from "./rounds";

/**
 * Club ranking a tournament is drawn from: the final league tables, and the temporary seeding while the
 * leagues are not finished. A tournament that has started on the temporary seeding stays on it, so the
 * draw does not change half way.
 */
export function tournamentRanking(
  def: TournamentDef,
  matches: Record<string, StoredMatch>,
  events: ReadonlyMap<string, StoredTeamEvent>,
): { clubs: string[]; temporary: boolean } {
  if (def.manualClubOrder) return { clubs: def.manualClubOrder, temporary: false };

  const seeding = getDeterministicDefaultClubOrder();
  const first = def.rounds[0]!;
  const startedOnSeeding = drawGroups(seeding, first, roundSeed(def, first.id)).some((group) => {
    const stored = events.get(tournamentFixtureId(def.competition, first.id, group.groupNumber));
    return stored !== undefined && group.clubIds.every((id) => stored.nations.includes(id));
  });

  const league = getTemporaryClubRanking({ matches });
  return !startedOnSeeding && league.status === "resolved"
    ? { clubs: league.clubs, temporary: false }
    : { clubs: seeding, temporary: true };
}
