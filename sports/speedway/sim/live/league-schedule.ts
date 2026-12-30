import { addDays, fromGameTime } from "./warsaw-time";

/** Default kickoffs of one round (no saved schedule), by the match's place inside its matchday. */
export const KICKOFF_TIMES = ["16:30", "17:00", "18:00", "19:30"];
/** The same pattern as minutes after the first kickoff, used by "Spread kickoffs". */
const SPREAD_MINUTES = [0, 30, 90, 180];
export const DAY_MINUTES = 24 * 60;
/** A heat a minute: a match takes about 15 minutes, so rounds cannot follow faster than this. */
export const MIN_ROUND_GAP_MINUTES = 20;

export type ScheduleFixture = { id: string; competitionId: string; matchday: number; week: number };

export type LeagueStart = {
  /** First round, game time. */
  date: string;
  time: string;
  /** Gap between rounds in minutes. Whole days keep the clock time across summer / winter time. */
  everyMinutes: number;
  /** Matches of a round start in groups (+0, +30, +90, +180 min) instead of all at once. */
  spread: boolean;
};

/**
 * Kickoffs of the league from one start: the first week that still has a match to play starts then,
 * every next one `everyMinutes` later (weeks with nothing to play leave no gap).
 * Finished and started matches get no new kickoff.
 */
export function buildLeagueSchedule(
  fixtures: readonly ScheduleFixture[],
  start: LeagueStart,
  finished: ReadonlySet<string>,
  started: ReadonlySet<string> = new Set(),
): { fixtureId: string; startsAt: string }[] {
  const weeks = [...new Set(fixtures.filter((f) => !finished.has(f.id)).map((f) => f.week))].sort(
    (a, b) => a - b,
  );
  const wholeDays = start.everyMinutes % DAY_MINUTES === 0;
  const roundStart = (index: number): number =>
    wholeDays
      ? fromGameTime(
          addDays(start.date, index * (start.everyMinutes / DAY_MINUTES)),
          start.time,
        ).getTime()
      : fromGameTime(start.date, start.time).getTime() + index * start.everyMinutes * 60_000;

  const slots = new Map<string, number>();
  return fixtures.flatMap((fixture) => {
    // The slot counts every match of the matchday, so a match keeps its place whatever is played.
    const key = `${fixture.competitionId}:${fixture.matchday}`;
    const slot = slots.get(key) ?? 0;
    slots.set(key, slot + 1);
    if (finished.has(fixture.id) || started.has(fixture.id)) return [];

    const offset = start.spread ? SPREAD_MINUTES[slot % SPREAD_MINUTES.length]! : 0;
    const startsAt = roundStart(weeks.indexOf(fixture.week)) + offset * 60_000;
    return [{ fixtureId: fixture.id, startsAt: new Date(startsAt).toISOString() }];
  });
}
