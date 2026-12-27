import assert from "node:assert/strict";

import { LEAGUE_FINAL_FIXTURES, SEASON_FIXTURES } from "../sports/speedway/data/season";
import { buildLeagueSchedule } from "../sports/speedway/sim/live/league-schedule";
import { fromGameTime, toGameTime } from "../sports/speedway/sim/live/warsaw-time";

// 1. Polish time -> UTC, winter and summer.
assert.equal(fromGameTime("2026-12-28", "16:30").toISOString(), "2026-12-28T15:30:00.000Z");
assert.equal(fromGameTime("2027-04-05", "16:30").toISOString(), "2027-04-05T14:30:00.000Z");
assert.deepEqual(toGameTime("2027-04-05T14:30:00Z"), { date: "2027-04-05", time: "16:30" });

const league = [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES].filter((f) =>
  /^(east|west)-/.test(f.competitionId),
);

// 2. Every unplayed match gets a date; the first week starts on the chosen day.
const weekly = { date: "2026-12-28", time: "16:30", everyMinutes: 7 * 1440, spread: true };
const all = buildLeagueSchedule(league, weekly, new Set());
assert.equal(all.length, league.length);
const dates = [...new Set(all.map((k) => toGameTime(k.startsAt).date))].sort();
assert.equal(dates[0], "2026-12-28");
assert.equal(dates[1], "2027-01-04");

// 3. After the first week is played, the next one moves to the start date and keeps its times.
const firstWeek = Math.min(...league.map((f) => f.week));
const played = new Set(league.filter((f) => f.week === firstWeek).map((f) => f.id));
const rest = buildLeagueSchedule(league, weekly, played);
assert.equal(rest.length, league.length - played.size);
assert.equal(rest.map((k) => toGameTime(k.startsAt).date).sort()[0], "2026-12-28");
const timeOf = (list: typeof all, id: string) =>
  toGameTime(list.find((k) => k.fixtureId === id)!.startsAt).time;
assert.equal(timeOf(rest, rest[0]!.fixtureId), timeOf(all, rest[0]!.fixtureId));

// 4. A started match keeps its kickoff.
const [first] = league;
assert.ok(
  !buildLeagueSchedule(league, weekly, new Set(), new Set([first!.id])).some(
    (k) => k.fixtureId === first!.id,
  ),
);

// 5. A round every 30 minutes: all matches of a round at once, the whole season inside a day.
const fast = buildLeagueSchedule(
  league,
  { date: "2026-12-28", time: "06:00", everyMinutes: 30, spread: false },
  new Set(),
);
const starts = [...new Set(fast.map((k) => k.startsAt))].sort();
assert.equal(starts.length, dates.length);
assert.equal(Date.parse(starts[1]!) - Date.parse(starts[0]!), 30 * 60_000);
assert.equal(toGameTime(starts.at(-1)!).date, "2026-12-28");

console.log(`OK: ${all.length} league matches, ${dates.length} weeks, last on ${dates.at(-1)}`);
