"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { LEAGUE_FINAL_FIXTURES, SEASON_FIXTURES } from "@/sports/speedway/data/season";
import { resolveLeagueIds } from "@/sports/speedway/api/league";
import { MATCH_HEATS } from "@/sports/speedway/engine/v1";
import { matchModeSchema, type MatchMode } from "@/sports/speedway/types/schedule";
import { heatsPlayed } from "../match-summary";
import { readSummariesByPrefix } from "../results-store";
import { readSeasonStatus } from "../season-store";
import { ownerOff } from "../sim-access";
import { buildLeagueSchedule, DAY_MINUTES, MIN_ROUND_GAP_MINUTES } from "./league-schedule";
import { saveAuto, saveKickoffs, saveManual } from "./store";
import { fromGameTime } from "./warsaw-time";

export type ScheduleResult = { ok: true; message: string } | { ok: false; error: string };

/** One match, or one round of the selected league. */
export type ScheduleTarget = { fixtureId: string } | { group: string; matchday: number };

const UNIT_MINUTES = { minutes: 1, hours: 60, days: DAY_MINUTES } as const;

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const timeField = z.string().regex(/^\d{2}:\d{2}$/, "Pick a time");

const startSchema = z.object({
  date: dateField,
  time: timeField,
  every: z.coerce.number().int().positive(),
  unit: z.enum(["minutes", "hours", "days"]),
  spread: z.boolean(),
  mode: matchModeSchema,
});

const kickoffSchema = z.object({
  date: dateField,
  time: timeField,
  /** Minutes between the matches of a round. */
  gap: z.coerce.number().int().min(0).max(600),
});

const leagueFixtures = () => {
  const leagues = new Set(resolveLeagueIds(undefined));
  return [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES].filter((f) => leagues.has(f.competitionId));
};

/** Ids of the finished and of the started (not finished) league matches. */
async function progress() {
  const summaries = await readSummariesByPrefix(
    resolveLeagueIds(undefined).map((league) => `${league}-`),
  );
  const finished = new Set<string>();
  const started = new Set<string>();
  for (const [id, summary] of Object.entries(summaries)) {
    const heats = heatsPlayed(summary);
    if (heats >= MATCH_HEATS) finished.add(id);
    else if (heats > 0) started.add(id);
  }
  return { finished, started };
}

/** The matches of a target. Ids are resolved here, never trusted from the client. */
function fixtureIdsOf(target: ScheduleTarget): string[] {
  if ("fixtureId" in target) {
    return leagueFixtures()
      .filter((f) => f.id === target.fixtureId)
      .map((f) => f.id);
  }
  const leagues = new Set(resolveLeagueIds(target.group || undefined));
  return leagueFixtures()
    .filter((f) => f.matchday === target.matchday && leagues.has(f.competitionId))
    .map((f) => f.id);
}

async function switchMode(ids: string[], mode: MatchMode): Promise<string> {
  if (mode === "manual") {
    await saveManual(ids);
    return "Simulate mode";
  }
  const { finished, started } = await progress();
  const open = ids.filter((id) => !finished.has(id));
  const switched = await saveAuto(
    open.filter((id) => !started.has(id)),
    open.filter((id) => started.has(id)),
  );
  const skipped = open.length - switched;
  return skipped > 0
    ? `Auto: ${switched}. Skipped ${skipped} (no kickoff or kickoff in the past)`
    : `Auto: ${switched}`;
}

/** Owner in an active season; otherwise the error to return (not thrown, so the dialog shows it). */
async function scheduleOff(): Promise<ScheduleResult | null> {
  const denied = await ownerOff();
  if (denied) return denied;
  return (await readSeasonStatus()) === "active" ? null : { ok: false, error: "Season is closed" };
}

const done = (message: string): ScheduleResult => {
  revalidatePath("/", "layout");
  return { ok: true, message };
};

/** Kickoffs of every unplayed league match from the first round's date. */
export async function setLeagueStartAction(
  _previous: ScheduleResult | null,
  form: FormData,
): Promise<ScheduleResult> {
  const denied = await scheduleOff();
  if (denied) return denied;
  const parsed = startSchema.safeParse({
    ...Object.fromEntries(form),
    spread: form.get("spread") === "on",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { date, time, every, unit, spread, mode } = parsed.data;

  const everyMinutes = every * UNIT_MINUTES[unit];
  if (everyMinutes < MIN_ROUND_GAP_MINUTES) {
    return { ok: false, error: `Rounds need at least ${MIN_ROUND_GAP_MINUTES} minutes` };
  }
  if (spread && everyMinutes < DAY_MINUTES) {
    return { ok: false, error: "Spread kickoffs needs at least 1 day between rounds" };
  }
  if (fromGameTime(date, time).getTime() <= Date.now()) {
    return { ok: false, error: "The first kickoff must be in the future" };
  }

  const { finished, started } = await progress();
  const kickoffs = buildLeagueSchedule(
    leagueFixtures(),
    { date, time, everyMinutes, spread },
    finished,
    started,
  );
  await saveKickoffs(kickoffs);
  // Started matches keep their kickoff and their mode.
  const ids = kickoffs.map((k) => k.fixtureId);
  await switchMode(ids, mode);
  return done(`Scheduled ${ids.length} matches`);
}

/** Date and time of one match or one round. */
export async function setKickoffAction(
  target: ScheduleTarget,
  _previous: ScheduleResult | null,
  form: FormData,
): Promise<ScheduleResult> {
  const denied = await scheduleOff();
  if (denied) return denied;
  const parsed = kickoffSchema.safeParse({ gap: 0, ...Object.fromEntries(form) });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  const first = fromGameTime(parsed.data.date, parsed.data.time).getTime();
  if (first <= Date.now()) return { ok: false, error: "Kickoff must be in the future" };

  const { finished, started } = await progress();
  const ids = fixtureIdsOf(target).filter((id) => !finished.has(id) && !started.has(id));
  if (ids.length === 0) return { ok: false, error: "No match left to schedule" };

  await saveKickoffs(
    ids.map((fixtureId, index) => ({
      fixtureId,
      startsAt: new Date(first + index * parsed.data.gap * 60_000).toISOString(),
    })),
  );
  return done(`Saved (${ids.length})`);
}

/** Auto / Simulate of one match or one round. */
export async function setModeAction(
  target: ScheduleTarget,
  mode: MatchMode,
): Promise<ScheduleResult> {
  const denied = await scheduleOff();
  if (denied) return denied;
  if (!matchModeSchema.safeParse(mode).success) return { ok: false, error: "Unknown mode" };
  return done(await switchMode(fixtureIdsOf(target), mode));
}
