import { connection } from "next/server";

import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { storedSquadSchema, type SquadKind, type StoredSquad } from "@/sports/speedway/types/national-squad";
import {
  resolveSquad,
  squadKindOf,
  squadRecordId,
  type ResolvedSquad,
} from "./national-squad";
import { isNationCompetition } from "./participants";
import { readRecordsByPrefix, saveRecord } from "./results-store";

/**
 * Saved national squads: one record per season, nation and kind, in the results table next to the matches
 * (id "squad-<season>-<nation>-<kind>", see squadRecordId). No schema change.
 */

/**
 * The saved squad, or null when there is none, it cannot be read, or SUPABASE_* is not set.
 * Never throws, so the app works as it does without saved squads (everything falls back to the automatic pick).
 */
export async function getNationalSquad(
  seasonId: string,
  nationCode: string,
  kind: SquadKind,
): Promise<string[] | null> {
  // Outside the try: waiting for the request must not be swallowed by the catch below.
  await connection();
  const id = squadRecordId(seasonId, nationCode, kind);
  try {
    const parsed = storedSquadSchema.safeParse((await readRecordsByPrefix(id)).get(id));
    return parsed.success ? parsed.data.riderIds : null;
  } catch {
    return null;
  }
}

/** Saves a squad (insert or replace). The caller validates it; throws on database errors. */
export async function saveNationalSquad(
  seasonId: string,
  nationCode: string,
  kind: SquadKind,
  riderIds: readonly string[],
) {
  const record: StoredSquad = { riderIds: [...riderIds], savedAt: new Date().toISOString() };
  await saveRecord(squadRecordId(seasonId, nationCode, kind), record);
}

/** The squad of a nation as the rest of the app uses it: saved when valid, otherwise automatic. */
export async function getSquad(nationCode: string, kind: SquadKind): Promise<ResolvedSquad> {
  return resolveSquad(await getNationalSquad(CURRENT_SEASON_ID, nationCode, kind), nationCode, kind);
}

/** Squads of the nations playing a fixture, by nation code (rider ids). Empty for club competitions. */
export async function nationSquadsOf(
  competitionId: string,
  nationCodes: readonly string[],
): Promise<Record<string, string[]>> {
  if (!isNationCompetition(competitionId)) return {};
  const kind = squadKindOf(competitionId);
  const squads = await Promise.all(
    nationCodes.map(async (code) => [code, (await getSquad(code, kind)).riderIds] as const),
  );
  return Object.fromEntries(squads);
}
