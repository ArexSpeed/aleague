import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";

import type { PlayedHeat, Weather } from "@/sports/speedway/engine/v1";
import type { RiderRatings } from "@/sports/speedway/types/rider-ratings";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { applyStoredRiders } from "@/sports/speedway/data/stored-riders";
import { storedRiderSchema, type StoredRider } from "@/sports/speedway/types/roster-edit";
import { summarizeMatch, type MatchSummary } from "./match-summary";
import { assertSeasonWritable } from "./season-store";
import { ensureSeason } from "./ensure-season";

/**
 * Match results of the test version, kept in one Supabase table: `sim_matches`,
 * a row per match with the whole `StoredMatch` in the jsonb column `data`.
 * `attempt` survives a reset: a reset empties `data` and changes `attempt`, so the next run is a different match.
 */

export type StoredMatch = {
  fixtureId: string;
  engine: string;
  /** Re-rolling a match (reset) changes the seed, so the next run is a different match. */
  seed: string;
  luck: number;
  weather: Weather;
  /** Clubs of a match whose participants come from a draw (cup). Fixed when the match is created,
   *  so a later change of the draw cannot swap the clubs under a started match. */
  homeId?: string;
  awayId?: string;
  /** Rider ids by slot (the format's squad size: 8 in the club league, 7 in Nation League). */
  squads: { home: string[]; away: string[] };
  /** Heats played so far, in order. 15 = the match is finished. */
  heats: PlayedHeat[];
  /** Skills and form set by hand for this match (test tool). They replace the season values of that rider. */
  riderOverrides?: Record<string, RiderRatings>;
  substitutions?: Record<
    number,
    Record<number, { riderId: string; kind: "normal" | "tactic"; auto?: boolean }>
  >;
};

/** What the table holds for a fixture. No row = `{ attempt: 0, data: null }`. */
export type MatchRow = { attempt: number; data: StoredMatch | null };

const TABLE = "speedway_sim_matches";
/** Primary key of the table. */
const CONFLICT = "season_id,fixture_id";
const INDIVIDUAL_PREFIX = "individual-";
/** National squads (squadRecordId in national-squad.ts): saved here, but they are not matches. */
const SQUAD_PREFIX = "squad-";
/** Multi-nation matches (eventRecordId in team-event/setup.ts): saved here, but they are not two-sided matches. */
const EVENT_PREFIX = "event-";
/** Rider edits and new riders (rosterRecordId in roster-edits.ts): saved here, but they are not matches. */
const ROSTER_PREFIX = "roster-";
/** Supabase returns at most 1000 rows per request. */
const PAGE = 1000;

function createSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, {
    db: { schema: "aleague" },
    auth: { persistSession: false },
    // Results change all the time: never let Next cache the requests.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

let client: ReturnType<typeof createSupabase> | undefined;

export const supabase = () => (client ??= createSupabase());

function chunks<T>(items: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < items.length; i += size) parts.push(items.slice(i, i + size));
  return parts;
}

function fail(error: { message: string }): never {
  throw new Error(`Database error: ${error.message}`);
}

const toRow = (r: { attempt: unknown; data: unknown }): MatchRow => ({
  attempt: Number(r.attempt ?? 0),
  data: (r.data as StoredMatch | null) ?? null,
});

/** One fixture: its stored match (if any) and the attempt number. */
export async function getRow(
  fixtureId: string,
  season: string = CURRENT_SEASON_ID,
): Promise<MatchRow> {
  await ensureRiders();
  const db = supabase();
  if (!db) return { attempt: 0, data: null };

  const { data, error } = await db
    .from(TABLE)
    .select("attempt, data")
    .eq("season_id", season)
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (error) fail(error);
  return data ? toRow(data) : { attempt: 0, data: null };
}

/** Many fixtures at once (a round). Fixtures without a row are missing from the map. */
export async function getRows(fixtureIds: string[]): Promise<Map<string, MatchRow>> {
  const rows = new Map<string, MatchRow>();
  await ensureRiders();
  const db = supabase();
  if (!db) return rows;

  for (const part of chunks(fixtureIds, 100)) {
    const { data, error } = await db
      .from(TABLE)
      .select("fixture_id, attempt, data")
      .eq("season_id", CURRENT_SEASON_ID)
      .in("fixture_id", part);
    if (error) fail(error);
    for (const r of data ?? []) rows.set(r.fixture_id as string, toRow(r));
  }
  return rows;
}

/** Saves matches (insert or update). Does not touch `attempt`. */
export async function saveMatches(matches: StoredMatch[]) {
  await ensureSeason();
  await assertSeasonWritable();
  if (!matches.length) return;
  const db = supabase();
  if (!db) return;

  for (const part of chunks(matches, 20)) {
    const { error } = await db.from(TABLE).upsert(
      part.map((m) => ({
        season_id: CURRENT_SEASON_ID,
        fixture_id: m.fixtureId,
        data: m,
        summary: summarizeMatch(m),
      })),
      { onConflict: CONFLICT },
    );
    if (error) fail(error);
  }
}

export const saveMatch = (match: StoredMatch) => saveMatches([match]);

/** Empties a match; `reroll` makes the next run of it a different match. */
export async function removeMatch(fixtureId: string, reroll: boolean) {
  await ensureSeason();
  await assertSeasonWritable();
  const db = supabase();
  if (!db) return;

  const row: Record<string, unknown> = {
    season_id: CURRENT_SEASON_ID,
    fixture_id: fixtureId,
    data: null,
    summary: null,
  };
  if (reroll) row.attempt = Date.now();
  const { error } = await db.from(TABLE).upsert(row, { onConflict: CONFLICT });
  if (error) fail(error);
}

/** Empties every match of the season; each of them is a different match next time. */
export async function clearMatches() {
  await ensureSeason();
  await assertSeasonWritable();
  const db = supabase();
  if (!db) return;

  const { error } = await db
    .from(TABLE)
    .update({ data: null, summary: null, attempt: Date.now() })
    .eq("season_id", CURRENT_SEASON_ID)
    .not("data", "is", null)
    // A reset removes results; the squads a player picked and the rider edits stay.
    .not("fixture_id", "like", `${SQUAD_PREFIX}%`)
    .not("fixture_id", "like", `${ROSTER_PREFIX}%`);
  if (error) fail(error);
}

/** For pages: waits for the request first, so results are never frozen into a prerendered page. */
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Every page of a query: Supabase returns at most PAGE rows per request. */
async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) fail(error);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) break;
  }
  return rows;
}

/**
 * Adds to `into` the summaries of the matches whose fixture id starts with `prefix`
 * (null = every match: not the individual, squad and event records).
 * A match saved before the `summary` column existed has none yet, so it is summarized from its `data`.
 * The result is the same with or without the backfill (scripts/backfill-summary.ts), only bigger without it.
 */
async function collectSummaries(
  into: Record<string, MatchSummary>,
  prefix: string | null,
  season: string = CURRENT_SEASON_ID,
) {
  const db = supabase();

  const summarized = await fetchAll<{ fixture_id: string; summary: MatchSummary }>((from, to) => {
    const query = db
      .from(TABLE)
      .select("fixture_id, summary")
      .eq("season_id", season)
      .not("summary", "is", null);
    return (
      prefix === null
        ? query
            .not("fixture_id", "like", `${INDIVIDUAL_PREFIX}%`)
            .not("fixture_id", "like", `${SQUAD_PREFIX}%`)
            .not("fixture_id", "like", `${EVENT_PREFIX}%`)
            .not("fixture_id", "like", `${ROSTER_PREFIX}%`)
        : query.like("fixture_id", `${prefix}%`)
    )
      .order("fixture_id")
      .range(from, to);
  });
  for (const row of summarized) into[row.fixture_id] = row.summary;

  const legacy = await fetchAll<{ fixture_id: string; data: StoredMatch }>((from, to) => {
    const query = db
      .from(TABLE)
      .select("fixture_id, data")
      .eq("season_id", season)
      .is("summary", null)
      .not("data", "is", null);
    return (
      prefix === null
        ? query
            .not("fixture_id", "like", `${INDIVIDUAL_PREFIX}%`)
            .not("fixture_id", "like", `${SQUAD_PREFIX}%`)
            .not("fixture_id", "like", `${EVENT_PREFIX}%`)
            .not("fixture_id", "like", `${ROSTER_PREFIX}%`)
        : query.like("fixture_id", `${prefix}%`)
    )
      .order("fixture_id")
      .range(from, to);
  });
  for (const row of legacy) {
    if (Array.isArray(row.data?.heats)) into[row.fixture_id] = summarizeMatch(row.data);
  }
}

/** For pages: waits for the request first, so results are never frozen into a prerendered page. */
async function loadSummaries(
  season: string = CURRENT_SEASON_ID,
): Promise<Record<string, MatchSummary>> {
  await connection();
  const summaries: Record<string, MatchSummary> = {};
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return summaries;
  try {
    await ensureRiders();
    await collectSummaries(summaries, null, season);
  } catch (error) {
    // A page shows what it could read instead of failing.
    console.error("readSummaries failed", error);
  }
  return summaries;
}

/** Short form of every match, by fixture id: all that tables and statistics need. Cached per request. */
export const readSummaries = cache(loadSummaries);

/**
 * Summaries of the matches whose fixture id starts with one of the prefixes.
 * It throws on errors: a draw made from partial results would be wrong.
 */
export async function readSummariesByPrefix(
  prefixes: string[],
): Promise<Record<string, MatchSummary>> {
  await connection();
  const summaries: Record<string, MatchSummary> = {};
  await ensureRiders();
  for (const prefix of prefixes) await collectSummaries(summaries, prefix);
  return summaries;
}

/** Saves one record that is not a match (individual cycle / tournament). `data` is validated by the caller. */
export async function saveRecord(id: string, data: unknown) {
  await ensureSeason();
  await assertSeasonWritable();
  const { error } = await supabase()
    .from(TABLE)
    .upsert({ season_id: CURRENT_SEASON_ID, fixture_id: id, data }, { onConflict: CONFLICT });
  if (error) fail(error);
}

/** Several records in one request. */
export async function saveRecords(records: { id: string; data: unknown }[]) {
  await ensureSeason();
  await assertSeasonWritable();
  if (!records.length) return;
  const { error } = await supabase()
    .from(TABLE)
    .upsert(
      records.map((r) => ({ season_id: CURRENT_SEASON_ID, fixture_id: r.id, data: r.data })),
      { onConflict: CONFLICT },
    );
  if (error) fail(error);
}

/** Raw records whose id starts with the prefix. Throws on errors; the caller parses `data`. */
export async function readRecordsByPrefix(prefix: string): Promise<Map<string, unknown>> {
  await connection();
  await ensureRiders();
  const records = new Map<string, unknown>();
  const db = supabase();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from(TABLE)
      .select("fixture_id, data")
      .eq("season_id", CURRENT_SEASON_ID)
      .like("fixture_id", `${prefix}%`)
      .not("data", "is", null)
      .order("fixture_id")
      .range(from, from + PAGE - 1);
    if (error) fail(error);
    for (const row of data ?? []) records.set(row.fixture_id as string, row.data);
    if ((data?.length ?? 0) < PAGE) break;
  }
  return records;
}

/**
 * Rider edits of the season (Teams > Riders) are applied to the shared riders (data/stored-riders.ts),
 * so a changed skill or club reaches matches, tournaments and squads, not only the Riders list.
 * Every read above calls this first; React `cache` makes it one query per request. Without SUPABASE_*
 * the riders stay as they are in riders.json. It throws on database errors: a match played with
 * outdated skills would be wrong.
 */
async function loadStoredRiders(): Promise<void> {
  // The riders of the right season first, then their edits.
  await ensureSeason();
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const prefix = `${ROSTER_PREFIX}${CURRENT_SEASON_ID}-`;
  const db = supabase();
  const rows = await fetchAll<{ fixture_id: string; data: unknown }>((from, to) =>
    db
      .from(TABLE)
      .select("fixture_id, data")
      .eq("season_id", CURRENT_SEASON_ID)
      .like("fixture_id", `${prefix}%`)
      .not("data", "is", null)
      .order("fixture_id")
      .range(from, to),
  );
  const edits = new Map<string, StoredRider>();
  for (const row of rows) {
    const parsed = storedRiderSchema.safeParse(row.data);
    if (parsed.success) edits.set(row.fixture_id.slice(prefix.length), parsed.data);
  }
  applyStoredRiders(edits);
}

export const ensureRiders = cache(loadStoredRiders);

/** Every row of the current season, for End season. Throws on errors: partial data must not be saved. */
export async function readSeasonRows() {
  await ensureSeason();
  const db = supabase();
  return fetchAll<{ fixture_id: string; data: StoredMatch | null; summary: MatchSummary | null }>(
    (from, to) =>
      db
        .from(TABLE)
        .select("fixture_id, data, summary")
        .eq("season_id", CURRENT_SEASON_ID)
        .order("fixture_id")
        .range(from, to),
  );
}
