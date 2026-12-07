import assert from "node:assert/strict";

import { CLUBS, LEAGUE_FINAL_FIXTURES, SEASON_FIXTURES } from "../sports/speedway/data/season";
import { finishMatch } from "../sports/speedway/engine/v1";
import { resolveLeagueStages } from "../sports/speedway/sim/league/resolve";
import { leagueTable } from "../sports/speedway/sim/league/table";
import { newStoredMatch, setupOf } from "../sports/speedway/sim/match-setup";
import type { StoredMatch } from "../sports/speedway/sim/results-store";

// Number of final matches and their rounds.
const EXPECTED: Record<string, [matches: number, first: number, last: number]> = {
  "west-gold": [60, 23, 32],
  "east-silver": [24, 15, 20],
  "west-silver": [60, 11, 20],
};
for (const [league, [count, first, last]] of Object.entries(EXPECTED)) {
  const own = LEAGUE_FINAL_FIXTURES.filter((f) => f.competitionId === league);
  const days = own.map((f) => f.matchday);
  assert.deepEqual(
    [own.length, Math.min(...days), Math.max(...days)],
    [count, first, last],
    league,
  );
}
assert.ok(!LEAGUE_FINAL_FIXTURES.some((f) => f.competitionId === "east-gold"));

// The whole regular season of the three leagues.
const matches: Record<string, StoredMatch> = {};
for (const fixture of SEASON_FIXTURES.filter((f) => f.competitionId in EXPECTED)) {
  const match = newStoredMatch(fixture.id, 0);
  match.heats = finishMatch(setupOf(match), match.heats);
  matches[fixture.id] = match;
}

// One result short: that league waits, the others are ready.
const lastWestGold = SEASON_FIXTURES.filter((f) => f.competitionId === "west-gold").at(-1)!.id;
const short = { ...matches };
delete short[lastWestGold];
const pending = resolveLeagueStages(short);
assert.deepEqual(pending.finals.get("west-gold"), { status: "pending", lastRound: 22, missing: 1 });
assert.equal(pending.finals.get("east-silver")?.status, "ready");
assert.ok(![...pending.participants.keys()].some((id) => id.startsWith("west-gold-")));

// Complete results.
const { participants } = resolveLeagueStages(matches);
assert.equal(participants.size, LEAGUE_FINAL_FIXTURES.length);
assert.deepEqual(resolveLeagueStages(matches).participants, participants);

const pairs = new Set<string>();
const perRound = new Set<string>();
for (const f of LEAGUE_FINAL_FIXTURES) {
  const { homeId, awayId } = participants.get(f.id)!;
  const pair = `${homeId}-${awayId}`;
  assert.ok(!pairs.has(pair), `${pair} twice with the same host`);
  pairs.add(pair);
  for (const id of [homeId, awayId]) {
    assert.equal(CLUBS.find((c) => c.id === id)?.leagueId, f.competitionId);
    const key = `${id}@${f.matchday}`;
    assert.ok(!perRound.has(key), `${key} plays twice`);
    perRound.add(key);
  }
}
for (const pair of pairs) assert.ok(pairs.has(pair.split("-").reverse().join("-")), pair);

// Tables: Group A / B before the final stage.
assert.deepEqual(
  leagueTable("west-silver", {}).map((g) => g.title),
  ["Group A", "Group B"],
);

const places = (league: string, zone: string) =>
  leagueTable(league, matches)
    .flatMap((g) => g.rows)
    .filter((r) => r.zone === zone)
    .map((r) => r.pos);
assert.deepEqual(places("west-gold", "relegation"), [11, 12]);
assert.deepEqual(places("east-silver", "promotion"), [1, 2]);
assert.deepEqual(places("west-silver", "promotion"), [1, 2]);

// carry: how many regular season matches each club starts the final stage with.
for (const [carry, games] of [
  ["all", 10],
  ["head-to-head", 4],
  ["none", 0],
] as const) {
  const rows = leagueTable("west-silver", matches, { carry }).flatMap((g) => g.rows);
  assert.ok(rows.every((r) => r.stats.games === games), carry);
}

console.log("check-league-stages: OK");
