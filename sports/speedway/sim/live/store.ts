import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import {
  matchOrderSchema,
  scheduleEntrySchema,
  type MatchOrder,
  type ScheduleEntry,
} from "@/sports/speedway/types/schedule";
import { supabase } from "../results-store";

/** Server only: the kickoff schedule and the owner's lineup orders (docs/sql/live-matches.sql). */

const SCHEDULE = "speedway_schedule";
const ORDERS = "speedway_match_orders";
const MATCHES = "speedway_sim_matches";
/** Supabase returns at most 1000 rows per request. */
const PAGE = 1000;

function fail(error: { message: string }): never {
  throw new Error(`Database error: ${error.message}`);
}

/** Postgres returns "+00:00"; keep one ISO form in the app. */
const iso = (value: string | null) => (value ? new Date(value).toISOString() : null);

/** The whole schedule of the season, by fixture id. */
export async function readSchedule(): Promise<Map<string, ScheduleEntry>> {
  const entries = new Map<string, ScheduleEntry>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase()
      .from(SCHEDULE)
      .select("fixture_id, mode, starts_at, next_heat_at, finished_at, coach_home, coach_away")
      .eq("season_id", CURRENT_SEASON_ID)
      .order("fixture_id")
      .range(from, from + PAGE - 1);
    if (error) fail(error);
    for (const r of data ?? []) {
      const entry = scheduleEntrySchema.parse({
        fixtureId: r.fixture_id,
        mode: r.mode,
        startsAt: iso(r.starts_at),
        nextHeatAt: iso(r.next_heat_at),
        finishedAt: iso(r.finished_at),
        coachHome: r.coach_home,
        coachAway: r.coach_away,
      });
      entries.set(entry.fixtureId, entry);
    }
    if ((data?.length ?? 0) < PAGE) break;
  }
  return entries;
}

/** Sets kickoffs. Mode and coach switches of existing rows stay; new rows are manual. */
export async function saveKickoffs(kickoffs: { fixtureId: string; startsAt: string }[]) {
  if (!kickoffs.length) return;
  const { error } = await supabase()
    .from(SCHEDULE)
    .upsert(
      kickoffs.map((k) => ({
        season_id: CURRENT_SEASON_ID,
        fixture_id: k.fixtureId,
        starts_at: k.startsAt,
        next_heat_at: k.startsAt,
        finished_at: null,
      })),
      { onConflict: "season_id,fixture_id" },
    );
  if (error) fail(error);
}

const parts = <T>(items: T[], size = 100) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

/** Which of these matches are run by the cron. */
export async function readAutoIds(fixtureIds: string[]): Promise<Set<string>> {
  const auto = new Set<string>();
  for (const part of parts(fixtureIds)) {
    const { data, error } = await supabase()
      .from(SCHEDULE)
      .select("fixture_id")
      .eq("season_id", CURRENT_SEASON_ID)
      .eq("mode", "auto")
      .in("fixture_id", part);
    if (error) fail(error);
    for (const r of data ?? []) auto.add(r.fixture_id as string);
  }
  return auto;
}

/** Back to Simulate (for a started match this is a pause). */
export async function saveManual(fixtureIds: string[]) {
  for (const part of parts(fixtureIds)) {
    const { error } = await supabase()
      .from(SCHEDULE)
      .update({ mode: "manual" })
      .eq("season_id", CURRENT_SEASON_ID)
      .in("fixture_id", part);
    if (error) fail(error);
  }
}

/**
 * Auto. A match not started yet needs a kickoff in the future; a started one goes on in a minute.
 * Returns how many matches were switched.
 */
export async function saveAuto(notStarted: string[], started: string[]): Promise<number> {
  const now = Date.now();
  let switched = 0;
  const update = async (
    ids: string[],
    values: Record<string, string | null>,
    onlyFuture: boolean,
  ) => {
    for (const part of parts(ids)) {
      let query = supabase()
        .from(SCHEDULE)
        .update(values)
        .eq("season_id", CURRENT_SEASON_ID)
        .in("fixture_id", part);
      if (onlyFuture) query = query.gt("starts_at", new Date(now).toISOString());
      const { data, error } = await query.select("fixture_id");
      if (error) fail(error);
      switched += data?.length ?? 0;
    }
  };
  // `finished_at` is cleared: a match reset after it had finished must be ridden again.
  await update(notStarted, { mode: "auto", finished_at: null }, true);
  await update(
    started,
    { mode: "auto", finished_at: null, next_heat_at: new Date(now + 60_000).toISOString() },
    false,
  );
  return switched;
}

export async function readOrders(fixtureId: string): Promise<MatchOrder[]> {
  const { data, error } = await supabase()
    .from(ORDERS)
    .select("fixture_id, type, side, heat, position, rider_id, sub_kind, status, reason")
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", fixtureId)
    .order("heat")
    .order("position");
  if (error) fail(error);
  return (data ?? []).map((r) =>
    matchOrderSchema.parse({
      fixtureId: r.fixture_id,
      type: r.type,
      side: r.side,
      heat: r.heat,
      position: r.position,
      riderId: r.rider_id,
      subKind: r.sub_kind,
      status: r.status,
      reason: r.reason,
    }),
  );
}

/** A new order for the same place replaces the previous one. */
export async function saveOrders(orders: MatchOrder[]) {
  if (!orders.length) return;
  const { error } = await supabase()
    .from(ORDERS)
    .upsert(
      orders.map((o) => ({
        season_id: CURRENT_SEASON_ID,
        fixture_id: o.fixtureId,
        type: o.type,
        side: o.side,
        heat: o.heat,
        position: o.position,
        rider_id: o.riderId,
        sub_kind: o.subKind,
        status: o.status,
        reason: o.reason,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "season_id,fixture_id,type,side,heat,position" },
    );
  if (error) fail(error);
}

export type DueMatch = {
  fixtureId: string;
  /** The raw database value: the claim compares it as it is. */
  nextHeatAt: string;
  coachHome: boolean;
  coachAway: boolean;
};

/** Auto matches whose next heat is due, the longest waiting first. */
export async function readDue(now: Date, limit: number): Promise<DueMatch[]> {
  const { data, error } = await supabase()
    .from(SCHEDULE)
    .select("fixture_id, next_heat_at, coach_home, coach_away")
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("mode", "auto")
    .is("finished_at", null)
    .lte("starts_at", now.toISOString())
    .lte("next_heat_at", now.toISOString())
    .order("next_heat_at")
    .order("fixture_id")
    .limit(limit);
  if (error) fail(error);
  return (data ?? []).map((r) => ({
    fixtureId: r.fixture_id as string,
    nextHeatAt: r.next_heat_at as string,
    coachHome: r.coach_home as boolean,
    coachAway: r.coach_away as boolean,
  }));
}

/** Takes the heat: false when another tick was first or the match left Auto in the meantime. */
export async function claimHeat(due: DueMatch, next: string): Promise<boolean> {
  const { data, error } = await supabase()
    .from(SCHEDULE)
    .update({ next_heat_at: next })
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", due.fixtureId)
    .eq("mode", "auto")
    .eq("next_heat_at", due.nextHeatAt)
    .select("fixture_id");
  if (error) fail(error);
  return (data?.length ?? 0) > 0;
}

export async function saveFinished(fixtureId: string) {
  const { error } = await supabase()
    .from(SCHEDULE)
    .update({ finished_at: new Date().toISOString() })
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", fixtureId);
  if (error) fail(error);
}

/** One match of the schedule, null when it has no kickoff saved. */
export async function readScheduleEntry(fixtureId: string): Promise<ScheduleEntry | null> {
  const { data, error } = await supabase()
    .from(SCHEDULE)
    .select("fixture_id, mode, starts_at, next_heat_at, finished_at, coach_home, coach_away")
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (error) fail(error);
  if (!data) return null;
  return scheduleEntrySchema.parse({
    fixtureId: data.fixture_id,
    mode: data.mode,
    startsAt: iso(data.starts_at),
    nextHeatAt: iso(data.next_heat_at),
    finishedAt: iso(data.finished_at),
    coachHome: data.coach_home,
    coachAway: data.coach_away,
  });
}

export async function saveCoach(fixtureId: string, side: "home" | "away", on: boolean) {
  const { error } = await supabase()
    .from(SCHEDULE)
    .update(side === "home" ? { coach_home: on } : { coach_away: on })
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", fixtureId);
  if (error) fail(error);
}

/** Saves what happened to an order, unless the owner has changed it in the meantime. */
export async function saveOrderStatus(order: MatchOrder) {
  const { error } = await supabase()
    .from(ORDERS)
    .update({ status: order.status, reason: order.reason })
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", order.fixtureId)
    .eq("type", order.type)
    .eq("side", order.side)
    .eq("heat", order.heat)
    .eq("position", order.position)
    .eq("rider_id", order.riderId);
  if (error) fail(error);
}

/** Heats run, without reading the whole match: polled by every viewer. */
export async function readHeats(fixtureId: string): Promise<number> {
  const { data, error } = await supabase()
    .from(MATCHES)
    .select("heats:summary->heats")
    .eq("season_id", CURRENT_SEASON_ID)
    .eq("fixture_id", fixtureId)
    .maybeSingle();
  if (error) fail(error);
  return Number(data?.heats ?? 0);
}
