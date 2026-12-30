import { connection } from "next/server";

import { ensureSeason } from "@/sports/speedway/sim/ensure-season";
import { readHeats, readScheduleEntry } from "@/sports/speedway/sim/live/store";

/** The little a viewer polls every few seconds. Public: it says no more than the match page. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  try {
    await ensureSeason();
    const entry = await readScheduleEntry(id);
    if (!entry) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({
      mode: entry.mode,
      heats: await readHeats(id),
      startsAt: entry.startsAt,
      nextHeatAt: entry.nextHeatAt,
      now: new Date().toISOString(),
    });
  } catch (error) {
    console.error("live failed", error);
    return Response.json({ error: "Unavailable" }, { status: 503 });
  }
}
