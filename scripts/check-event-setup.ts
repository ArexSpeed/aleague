import assert from "node:assert/strict";

import { NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { finishEvent, getEventFormat } from "../sports/speedway/engine/v1/event";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import {
  drawTeamOrder,
  eventRecordId,
  eventSeed,
  eventSetupOf,
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import { RIDER_BY_ID } from "../sports/speedway/sim/match-setup";
import { storedTeamEventSchema } from "../sports/speedway/types/team-event";

/** Start of a multi-nation match (sim/team-event/setup.ts). Pure: no database. */

assert.equal(eventRecordId("nation-pairs-final"), "event-nation-pairs-final");
assert.equal(eventSeed("nation-pairs-final", 0, "season-1"), "nation-pairs-final");
assert.equal(eventSeed("nation-pairs-final", 7, "season-1"), "nation-pairs-final:7");

const NATIONS = ["ARK", "ARV", "CEL", "COS", "GOT", "MON", "RIV", "ROT"];
const order = drawTeamOrder(NATIONS, "seed-1");
assert.deepEqual([...order].sort(), [...NATIONS].sort(), "the draw is a permutation");
assert.deepEqual(
  drawTeamOrder([...NATIONS].reverse(), "seed-1"),
  order,
  "input order does not matter",
);
assert.deepEqual(drawTeamOrder(NATIONS, "seed-1"), order, "same seed, same draw");
assert.notDeepEqual(drawTeamOrder(NATIONS, "seed-2"), order, "other seed, other draw");

for (const fixture of NATION_EVENT_FIXTURES) {
  const nations = knownNations(fixture);
  if (fixture.stage === "final" && fixture.matchFormat === "four-team") {
    assert.equal(nations, null, `${fixture.id}: the final waits for the semifinals`);
    continue;
  }
  assert.ok(nations, `${fixture.id}: nations are known`);

  const format = getEventFormat(fixture.matchFormat);
  const kind = squadKindOf(fixture.competitionId);
  assert.equal(kind, fixture.juniors === "only" ? "junior" : "open");
  const nationSquads = Object.fromEntries(nations.map((code) => [code, autoPickSquad(code, kind)]));
  const input = { fixture, attempt: 0, luck: 1, nations, nationSquads };

  const stored = newStoredTeamEvent(input);
  assert.deepEqual(newStoredTeamEvent(input), stored, `${fixture.id}: deterministic`);
  assert.notEqual(newStoredTeamEvent({ ...input, attempt: 5 }).seed, stored.seed);
  assert.deepEqual([...stored.nations].sort(), [...nations].sort());
  assert.equal(stored.squads.length, format.teams);

  stored.squads.forEach((ids, team) => {
    assert.equal(ids.length, format.startersPerTeam + 1, `${fixture.id}: squad size`);
    for (const id of ids) {
      const rider = RIDER_BY_ID.get(id)!;
      assert.equal(rider.nation, stored.nations[team], `${fixture.id}: rider of the team's nation`);
      if (kind === "junior") assert.ok(rider.age <= JUNIOR_MAX_AGE, `${fixture.id}: junior only`);
    }
  });

  // It survives the database: JSON in, the same match out, and it can be played to the end.
  const setup = eventSetupOf(stored, fixture);
  stored.heats = finishEvent(setup);
  // JSON drops keys that are undefined, so both sides go through it.
  const json = (value: unknown) => JSON.parse(JSON.stringify(value));
  const roundTrip = storedTeamEventSchema.parse(json(stored));
  assert.deepEqual(roundTrip, json(stored), `${fixture.id}: schema round trip`);
  assert.equal(roundTrip.heats.length, format.heats.length);
  assert.deepEqual(
    json(finishEvent(eventSetupOf(roundTrip, fixture))),
    json(roundTrip.heats),
    "same match after reading",
  );
}

assert.ok(TEAM_EVENT_FIXTURE_BY_ID.has("nation-fours-semi-1"));
assert.throws(
  () =>
    newStoredTeamEvent({
      fixture: TEAM_EVENT_FIXTURE_BY_ID.get("nation-pairs-final")!,
      attempt: 0,
      luck: 1,
      nations: NATIONS.slice(0, 7),
      nationSquads: {},
    }),
  /needs 8 different nations/,
);

console.log("check-event-setup: OK");
