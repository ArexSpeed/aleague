import { nationSquadsOf } from "./national-squad-store";
import { FIXTURE_BY_ID, newStoredMatch } from "./match-setup";
import { resolveFixture } from "./resolve-fixture";
import { getRow, type MatchRow, type StoredMatch } from "./results-store";

/**
 * The stored match, or a fresh one that has not been started (and not saved) yet. A cup match takes
 * its clubs from the draw. `known` = the row, when the caller has already read it.
 */
export async function openMatch(
  fixtureId: string,
  known?: MatchRow,
): Promise<{ ok: true; match: StoredMatch } | { ok: false; error: string }> {
  const row = known ?? (await getRow(fixtureId));
  if (row.data) return { ok: true, match: row.data };
  const clubs = await resolveFixture(fixtureId);
  if (!clubs.ok) return clubs;
  const competitionId = FIXTURE_BY_ID.get(fixtureId)?.competitionId ?? "";
  const nationSquads = await nationSquadsOf(competitionId, [clubs.homeId, clubs.awayId]);
  return { ok: true, match: newStoredMatch(fixtureId, row.attempt, clubs, nationSquads) };
}
