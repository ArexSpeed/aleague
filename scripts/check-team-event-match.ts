import assert from "node:assert/strict";

import { NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { finishEvent, getEventFormat } from "../sports/speedway/engine/v1/event";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import {
  eventSetupOf,
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import { buildEventMatchView, eventTitle } from "../sports/speedway/sim/team-event/view";

/** Page data of a multi-nation match (sim/team-event/view.ts). Pure: no database. */

const fixtures = NATION_EVENT_FIXTURES;
const startOf = (id: string) => {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(id)!;
  const nations = knownNations(fixture)!;
  const kind = squadKindOf(fixture.competitionId);
  return {
    fixture,
    stored: newStoredTeamEvent({
      fixture,
      attempt: 0,
      luck: 1,
      nations,
      nationSquads: Object.fromEntries(nations.map((c) => [c, autoPickSquad(c, kind)])),
    }),
  };
};

assert.equal(eventTitle("nation-junior-fours"), "Nation Junior Fours");
assert.equal(eventTitle("nation-pairs"), "Nation Pairs");

// A final that waits for the semifinals.
const final = buildEventMatchView(
  TEAM_EVENT_FIXTURE_BY_ID.get("nation-fours-final")!,
  null,
  fixtures,
);
assert.equal(final.teams, null);
assert.deepEqual(final.waitingFor, [
  "1st of Semifinal 1",
  "2nd of Semifinal 1",
  "1st of Semifinal 2",
  "2nd of Semifinal 2",
]);
assert.equal(final.nextHeat, null);

for (const id of ["nation-fours-semi-1", "nation-junior-pairs-final"]) {
  const { fixture, stored } = startOf(id);
  const format = getEventFormat(fixture.matchFormat);

  // Not started: every heat is listed, the first one can be ridden, nothing has points.
  const fresh = buildEventMatchView(fixture, stored, fixtures);
  assert.equal(fresh.status, "not-started");
  assert.equal(fresh.heats.length, format.heats.length);
  assert.equal(fresh.nextHeat, 1);
  assert.equal(fresh.teams!.length, format.teams);
  assert.deepEqual(fresh.heatPoints, [...format.pointsByPosition]);
  assert.ok(fresh.heats.every((h) => !h.played && h.starts.length === 4));
  assert.ok(fresh.heats[0]!.starts.every((s) => s.riderId && s.number !== null));
  // CHANGED: Fours have helmets by team (A red, B blue, C white, D yellow),
  // Pairs by gate (A red, B white, C blue, D yellow).
  assert.deepEqual(
    fresh.heats[0]!.starts.map((s) => s.helmet),
    id.includes("fours") ? ["red", "blue", "white", "yellow"] : ["red", "white", "blue", "yellow"],
  );
  // Nominated heats wait for their ranking and say where the riders come from.
  const nominated = fresh.heats.filter((h) => h.nominated);
  assert.ok(nominated.length > 0);
  assert.ok(
    nominated.every((h) => h.starts.every((s) => !s.riderId && s.label.includes("after heat"))),
  );

  // Ridden to the end: everything is played, a shirt number belongs to the rider's own seat.
  const done = { ...stored, heats: finishEvent(eventSetupOf(stored, fixture)) };
  const view = buildEventMatchView(fixture, done, fixtures);
  assert.equal(view.status, "finished");
  assert.equal(view.nextHeat, null);
  assert.ok(
    view.heats.every((h) => h.played && h.starts.every((s) => s.riderId && s.points !== null)),
  );
  const total = view.standings.reduce((sum, row) => sum + row.points, 0);
  assert.equal(total, id.includes("pairs") ? 252 : 120, `${id}: table points`);
  assert.deepEqual(
    view.standings.map((r) => r.position),
    view.standings.map((_, i) => i + 1),
  );

  // Riders: all of the squads, their points add up to the points of all heats (also the nominated ones).
  assert.equal(
    view.riders.length,
    view.squads!.reduce((n, sq) => n + sq.riders.length, 0),
  );
  const riderPoints = view.riders.reduce((sum, r) => sum + r.points, 0);
  assert.equal(riderPoints, id.includes("pairs") ? 270 : 120, `${id}: rider points`);
  assert.equal(
    view.riders.reduce((n, r) => n + r.rides, 0),
    view.heats.length * 4,
  );
  assert.equal(
    fresh.riders.reduce((sum, r) => sum + r.points + r.rides, 0),
    0,
  );
  assert.equal(view.advancing, id.includes("fours") ? 2 : 0);

  // Half way: the next heat is the one after the last ridden.
  const half = buildEventMatchView(fixture, { ...done, heats: done.heats.slice(0, 5) }, fixtures);
  assert.equal(half.status, "in-progress");
  assert.equal(half.nextHeat, 6);
}

// Pairs extra heats are named after what they decide, and are not known before heat 28.
const pairs = buildEventMatchView(
  startOf("nation-pairs-final").fixture,
  startOf("nation-pairs-final").stored,
  fixtures,
);
assert.equal(pairs.heats[28]!.title, "Heat 29 · 3rd place");
assert.equal(pairs.heats[29]!.title, "Heat 30 · Final");
assert.ok(pairs.heats[29]!.starts.every((s) => s.team === null));

console.log("check-team-event-match: OK");
