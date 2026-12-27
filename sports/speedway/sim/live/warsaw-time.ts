/** Kickoffs are entered and shown in Polish time and stored in UTC. Pure, safe on the client. */

export const GAME_TIME_ZONE = "Europe/Warsaw";

const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: GAME_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** UTC instant -> { date: "YYYY-MM-DD", time: "HH:MM" } in game time. */
export function toGameTime(instant: Date | string): { date: string; time: string } {
  const p = Object.fromEntries(
    parts.formatToParts(new Date(instant)).map((part) => [part.type, part.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Game date and time -> UTC instant (summer and winter time included). */
export function fromGameTime(date: string, time: string): Date {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  if (Number.isNaN(wanted)) throw new Error(`Invalid date or time: ${date} ${time}`);
  const offsetAt = (instant: number) => {
    const local = toGameTime(new Date(instant));
    return Date.parse(`${local.date}T${local.time}:00Z`) - instant;
  };
  // The second pass corrects the offset when the first guess lands across a clock change.
  const guess = wanted - offsetAt(wanted);
  return new Date(wanted - offsetAt(guess));
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
