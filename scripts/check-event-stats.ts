import assert from "node:assert/strict";

import { NATION_EVENT_DEFINITIONS, NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { finishEvent } from "../sports/speedway/engine/v1/event";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import {
  computeEventRiderStats,
  computeNationEventPanel,
  eventStageLabel,
} from "../sports/speedway/sim/team-event/stats";
import type { ResolveInput } from "../sports/speedway/sim/team-event/resolve";
import {
  eventSetupOf,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import type { StoredTeamEvent } from "../sports/speedway/types/team-event";

/** Rider statistics of the multi-nation matches (sim/team-event/stats.ts). Pure: no database. */

const play = (fixtureId: string, nations: string[], heats: "all" | number) => {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(fixtureId)!;
  const tag = fixture.competitionId;
  const stored = newStoredTeamEvent({
    fixture,
    attempt: 0,
    luck: 1,
    nations,
    nationSquads: Object.fromEntries(nations.map((c) => [c, autoPickSquad(c, squadKindOf(tag))])),
  });
  const setup = eventSetupOf(stored, fixture);
  const all = finishEvent(setup, []);
  stored.heats = heats === "all" ? all : all.slice(0, heats);
  return stored;
};

const nationsOf = (id: string) => {
  const fixture = NATION_EVENT_FIXTURES.find((f) => f.id === id)!;
  return fixture.slots.map((slot) => ("nation" in slot ? slot.nation : "")) as string[];
};

const sum = (stats: ReturnType<typeof computeEventRiderStats>, key: "points" | "heats") =>
  [...stats.values()].reduce((total, rider) => total + rider[key], 0);

const pairsNations = nationsOf("nation-pairs-final");
assert.equal(pairsNations.length, 8);

const pairs = play("nation-pairs-final", pairsNations, "all");
const records = new Map<string, StoredTeamEvent>([["nation-pairs-final", pairs]]);

// Pairs: 270 points in 30 heats, 120 starts.
const stats = computeEventRiderStats(records, "nation-pairs");
assert.equal(sum(stats, "points"), 270);
assert.equal(sum(stats, "heats"), 120);
for (const rider of stats.values()) {
  assert.equal(rider.matches, 1);
  assert.equal(rider.bonus, 0);
  assert.equal(
    rider.firsts + rider.seconds + rider.thirds + rider.fourths,
    rider.heats,
    "places add up to heats",
  );
  assert.equal(rider.home.heats, 0);
  assert.equal(rider.away.heats, 0);
}

// Competitions are counted apart: the same record gives nothing to the other tags.
for (const tag of ["nation-fours", "nation-junior-fours", "nation-junior-pairs"] as const) {
  assert.equal(computeEventRiderStats(records, tag).size, 0, `${tag} stays empty`);
}

// A match that is not finished counts the heats ridden so far.
const partial = new Map([["nation-pairs-final", play("nation-pairs-final", pairsNations, 5)]]);
assert.equal(sum(computeEventRiderStats(partial, "nation-pairs"), "heats"), 20);

// Fours: two semifinals = 2 x 120 points.
const fours = new Map<string, StoredTeamEvent>([
  ["nation-fours-semi-1", play("nation-fours-semi-1", nationsOf("nation-fours-semi-1"), "all")],
  ["nation-fours-semi-2", play("nation-fours-semi-2", nationsOf("nation-fours-semi-2"), "all")],
]);
assert.equal(sum(computeEventRiderStats(fours, "nation-fours"), "points"), 240);
assert.equal(computeEventRiderStats(fours, "nation-pairs").size, 0);
assert.equal(computeEventRiderStats(fours, "nation-junior-fours").size, 0);

// Records as a plain object work as well as a Map.
assert.equal(
  sum(computeEventRiderStats(Object.fromEntries(records), "nation-pairs"), "points"),
  270,
);

// Aside of a nation (computeNationEventPanel).
const inputOf = (tag: string, stored: Map<string, StoredTeamEvent>): ResolveInput => ({
  definition: NATION_EVENT_DEFINITIONS.find((d) => d.id === tag)!,
  fixtures: NATION_EVENT_FIXTURES.filter((f) => f.competitionId === tag),
  leagueOrder: null,
  stored,
});

assert.deepEqual(["semi-1", "semi-2", "final"].map(eventStageLabel), ["SF1", "SF2", "Final"]);

// Pairs: every nation has one game, the places 1..8 are given once, table points add up to 252.
const pairsInput = inputOf("nation-pairs", records);
const panels = pairsNations.map((code) => ({ code, ...computeNationEventPanel(pairsInput, code) }));
for (const panel of panels) {
  assert.equal(panel.games.length, 1);
  assert.equal(panel.games[0]!.label, "Final");
  assert.equal(panel.games[0]!.status, "finished");
  assert.equal(panel.stats.events, 1);
  assert.equal(panel.stats.points, panel.games[0]!.points);
  assert.equal(panel.stats.heats, 14, "28 heats x 4 riders / 8 nations");
}
assert.deepEqual(panels.map((panel) => panel.games[0]!.place).sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.equal(
  panels.reduce((total, panel) => total + panel.stats.points, 0),
  252,
  "table heats only",
);
assert.deepEqual(panels.map((panel) => Number(panel.stats.place)).sort(), [1, 2, 3, 4, 5, 6, 7, 8]);

// A nation outside the competition has nothing; no match yet = game listed, zeros, no place.
assert.equal(computeNationEventPanel(pairsInput, "XXX").games.length, 0);
const empty = computeNationEventPanel(inputOf("nation-pairs", new Map()), pairsNations[0]!);
assert.equal(empty.games.length, 1);
assert.equal(empty.games[0]!.status, "not-started");
assert.equal(empty.games[0]!.place, null);
assert.equal(empty.stats.events, 0);
assert.equal(empty.stats.place, "–");

// Fours: a nation of semifinal 1 has SF1 with points; juniors are another competition.
const foursInput = inputOf("nation-fours", fours);
const first = nationsOf("nation-fours-semi-1")[0]!;
const foursPanel = computeNationEventPanel(foursInput, first);
assert.equal(foursPanel.games[0]!.label, "SF1");
assert.ok(foursPanel.stats.points > 0);
assert.equal(computeNationEventPanel(inputOf("nation-junior-fours", fours), first).stats.events, 0);

console.log("check-event-stats: ok");
