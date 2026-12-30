import { MATCH_HEATS } from "@/sports/speedway/engine/v1";
import { ensureSeason } from "../ensure-season";
import { playHeatByCoach } from "../match-coach";
import { openMatch } from "../open-match";
import { getRows, saveMatches, type StoredMatch } from "../results-store";
import { readSeasonStatus } from "../season-store";
import { applyOrders } from "./orders";
import {
  claimHeat,
  readDue,
  readOrders,
  saveFinished,
  saveOrderStatus,
  type DueMatch,
} from "./store";
import type { MatchOrder } from "@/sports/speedway/types/schedule";

const LIMIT = 100;
const PARALLEL = 8;
const HEAT_MS = 60_000;

export type TickReport = {
  due: number;
  ridden: number;
  finished: number;
  waiting: number;
  errors: { fixtureId: string; error: string }[];
  ms: number;
};

/** A heat a minute from the planned time; after a break from now, with no catching up. */
function nextHeatAt(planned: string, now: number): string {
  const next = Date.parse(planned) + HEAT_MS;
  return new Date(next > now ? next : now + HEAT_MS).toISOString();
}

type Ride = { due: DueMatch; match: StoredMatch; orders: MatchOrder[] };

/** Rides one heat of every due Auto match. Safe to call many times at once: a heat is claimed first. */
export async function runTick(): Promise<TickReport> {
  const started = Date.now();
  const report: TickReport = { due: 0, ridden: 0, finished: 0, waiting: 0, errors: [], ms: 0 };
  const failed = (fixtureId: string, error: unknown) =>
    report.errors.push({
      fixtureId,
      error: error instanceof Error ? error.message : String(error),
    });
  const end = () => ({ ...report, ms: Date.now() - started });

  await ensureSeason();
  if ((await readSeasonStatus()) !== "active") return end();

  const due = await readDue(new Date(started), LIMIT);
  report.due = due.length;
  if (!due.length) return end();

  const claimed: DueMatch[] = [];
  for (let i = 0; i < due.length; i += PARALLEL) {
    await Promise.all(
      due.slice(i, i + PARALLEL).map(async (item) => {
        try {
          if (await claimHeat(item, nextHeatAt(item.nextHeatAt, started))) claimed.push(item);
        } catch (error) {
          failed(item.fixtureId, error);
        }
      }),
    );
  }

  // Read after the claim, so no other tick can be writing these matches.
  const rows = await getRows(claimed.map((c) => c.fixtureId));
  const rides: Ride[] = [];
  const done: string[] = [];
  for (let i = 0; i < claimed.length; i += PARALLEL) {
    await Promise.all(
      claimed.slice(i, i + PARALLEL).map(async (item) => {
        const { fixtureId } = item;
        try {
          const row = rows.get(fixtureId) ?? { attempt: 0, data: null };
          const opened = await openMatch(fixtureId, row);
          // Participants not known yet (final stage): try again in a minute.
          if (!opened.ok) return void (report.waiting += 1);
          const { match } = opened;
          if (match.heats.length >= MATCH_HEATS) return void done.push(fixtureId);

          const orders = applyOrders(match, await readOrders(fixtureId));
          const sides = [
            ...(item.coachHome ? (["home"] as const) : []),
            ...(item.coachAway ? (["away"] as const) : []),
          ];
          playHeatByCoach(match, sides);
          rides.push({ due: item, match, orders });
        } catch (error) {
          failed(fixtureId, error);
        }
      }),
    );
  }

  await saveMatches(rides.map((r) => r.match));
  report.ridden = rides.length;
  for (const { match } of rides) {
    if (match.heats.length >= MATCH_HEATS) done.push(match.fixtureId);
  }

  const after = [
    ...rides.flatMap((r) =>
      r.orders.map((o) => ({ id: o.fixtureId, run: () => saveOrderStatus(o) })),
    ),
    ...done.map((id) => ({ id, run: () => saveFinished(id) })),
  ];
  for (const task of after) {
    try {
      await task.run();
    } catch (error) {
      failed(task.id, error);
    }
  }
  report.finished = done.length;
  return end();
}
