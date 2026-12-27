import { addDays, fromGameTime } from "./warsaw-time";

/** Kickoff times of one round, given by the match's place inside its matchday. */
export const KICKOFF_TIMES = ["16:30", "17:00", "18:00", "19:30"];

export type ScheduleFixture = { id: string; competitionId: string; matchday: number; week: number };

/**
 * Dates of the league from one start date: the first week that still has a match to play gets
 * `startDate`, every next one is 7 days later (weeks with nothing to play leave no gap).
 * Finished and started matches get no new kickoff.
 */
export function buildLeagueSchedule(
  fixtures: readonly ScheduleFixture[],
  startDate: string,
  finished: ReadonlySet<string>,
  started: ReadonlySet<string> = new Set(),
): { fixtureId: string; startsAt: string }[] {
  const weeks = [...new Set(fixtures.filter((f) => !finished.has(f.id)).map((f) => f.week))].sort(
    (a, b) => a - b,
  );

  const slots = new Map<string, number>();
  return fixtures.flatMap((fixture) => {
    // The slot counts every match of the matchday, so a match keeps its time whatever is played.
    const key = `${fixture.competitionId}:${fixture.matchday}`;
    const slot = slots.get(key) ?? 0;
    slots.set(key, slot + 1);
    if (finished.has(fixture.id) || started.has(fixture.id)) return [];

    const date = addDays(startDate, weeks.indexOf(fixture.week) * 7);
    const time = KICKOFF_TIMES[slot % KICKOFF_TIMES.length]!;
    return [{ fixtureId: fixture.id, startsAt: fromGameTime(date, time).toISOString() }];
  });
}
