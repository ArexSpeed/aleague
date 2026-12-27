import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import {
  matchOrderSchema,
  scheduleEntrySchema,
  type MatchMode,
  type MatchOrder,
  type ScheduleEntry,
} from "@/sports/speedway/types/schedule";
import { supabase } from "../results-store";

/** Server only: the kickoff schedule and the owner's lineup orders (docs/sql/live-matches.sql). */

const SCHEDULE = "speedway_schedule";
const ORDERS = "speedway_match_orders";
const SEASON = CURRENT_SEASON_ID;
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
      .eq("season_id", SEASON)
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
        season_id: SEASON,
        fixture_id: k.fixtureId,
        starts_at: k.startsAt,
        next_heat_at: k.startsAt,
        finished_at: null,
      })),
      { onConflict: "season_id,fixture_id" },
    );
  if (error) fail(error);
}

/** Auto / Simulate. Only matches that already have a kickoff (a row) can be switched. */
export async function saveMode(fixtureIds: string[], mode: MatchMode) {
  for (let from = 0; from < fixtureIds.length; from += 100) {
    const { error } = await supabase()
      .from(SCHEDULE)
      .update({ mode })
      .eq("season_id", SEASON)
      .in("fixture_id", fixtureIds.slice(from, from + 100));
    if (error) fail(error);
  }
}

export async function readOrders(fixtureId: string): Promise<MatchOrder[]> {
  const { data, error } = await supabase()
    .from(ORDERS)
    .select("fixture_id, type, side, heat, position, rider_id, sub_kind, status, reason")
    .eq("season_id", SEASON)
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
        season_id: SEASON,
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
