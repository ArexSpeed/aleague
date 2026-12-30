import { createHash, timingSafeEqual } from "node:crypto";

import { runTick } from "@/sports/speedway/sim/live/tick";

export const maxDuration = 60;

const hash = (value: string) => createHash("sha256").update(value).digest();

/** Called by Supabase Cron (docs/sql/live-cron.sql) or scripts/tick-loop.mjs. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const report = await runTick();
    if (report.due) console.log("tick", JSON.stringify(report));
    return Response.json(report);
  } catch (error) {
    console.error("tick failed", error);
    return Response.json({ error: "Tick failed" }, { status: 500 });
  }
}
