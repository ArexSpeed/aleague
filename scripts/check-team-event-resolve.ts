import assert from "node:assert/strict";

import { NATION_EVENT_DEFINITIONS, NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import {
  eventPlaces,
  finishEvent,
  getEventFormat,
  setEventHeat,
} from "../sports/speedway/engine/v1/event";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import {
  competitionPlaces,
  idleDependents,
  lockedReason,
  resolveNations,
  type ResolveInput,
} from "../sports/speedway/sim/team-event/resolve";
import {
  eventSetupOf,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import type { StoredTeamEvent } from "../sports/speedway/types/team-event";

/** Seeding, the final of Nation Fours, places 5-8 and the locks (sim/team-event/resolve.ts). Pure: no database. */

const TAG = "nation-fours";
const definition = NATION_EVENT_DEFINITIONS.find((d) => d.id === TAG)!;
const fixtures = NATION_EVENT_FIXTURES.filter((f) => f.competitionId === TAG);
const fixture = (stage: string) => TEAM_EVENT_FIXTURE_BY_ID.get(`${TAG}-${stage}`)!;
const input = (
  stored: Map<string, StoredTeamEvent>,
  leagueOrder: string[] | null = null,
): ResolveInput => ({
  definition,
  fixtures,
  leagueOrder,
  stored,
});

const play = (stage: string, nations: string[], ridden: "all" | number) => {
  const f = fixture(stage);
  const stored = newStoredTeamEvent({
    fixture: f,
    attempt: 0,
    luck: 1,
    nations,
    nationSquads: Object.fromEntries(nations.map((c) => [c, autoPickSquad(c, squadKindOf(TAG))])),
  });
  const setup = eventSetupOf(stored, f);
  if (ridden === "all") stored.heats = finishEvent(setup, []);
  else
    for (let i = 0; i < ridden; i++)
      stored.heats.push(setEventHeat(setup, stored.heats, [1, 2, 3, 4]));
  return stored;
};

// Seeding from the definition: the stage seeds [1,4,5,8] and [2,3,6,7].
const seeds = definition.seedOrder;
assert.deepEqual(resolveNations(input(new Map()), fixture("semi-1")), [
  seeds[0],
  seeds[3],
  seeds[4],
  seeds[7],
]);
assert.equal(resolveNations(input(new Map()), fixture("final")), null);

// The final league table replaces the definition.
const league = [...seeds].reverse();
assert.deepEqual(resolveNations(input(new Map(), league), fixture("semi-1")), [
  league[0],
  league[3],
  league[4],
  league[7],
]);

// Semifinals ridden: the final gets the top two of each, in the order of the qualifiers.
const semi1 = play("semi-1", resolveNations(input(new Map()), fixture("semi-1"))!, "all");
const stored = new Map<string, StoredTeamEvent>([["nation-fours-semi-1", semi1]]);
assert.equal(resolveNations(input(stored), fixture("final")), null, "one semifinal is not enough");
const semi2 = play("semi-2", resolveNations(input(new Map()), fixture("semi-2"))!, "all");
stored.set("nation-fours-semi-2", semi2);
const finalists = resolveNations(input(stored), fixture("final"))!;
assert.equal(finalists.length, 4);
assert.equal(new Set(finalists).size, 4);

// Places 5-8: the third placed of the semifinals (5-6) and the fourth placed (7-8).
const places = competitionPlaces(input(stored));
assert.deepEqual(
  places.slice(0, 4).map((p) => p.nation),
  [null, null, null, null],
  "the final is not ridden",
);
const rest = places.slice(4).map((p) => p.nation);
assert.ok(rest.every(Boolean));
assert.equal(new Set([...rest, ...finalists]).size, 8, "every nation has a place");
const orderOf = (s: StoredTeamEvent) =>
  eventPlaces(getEventFormat("four-team"), s.heats).order.map((team) => s.nations[team]!);
const thirds = [orderOf(semi1)[2]!, orderOf(semi2)[2]!];
const fourths = [orderOf(semi1)[3]!, orderOf(semi2)[3]!];
assert.deepEqual([...rest.slice(0, 2)].sort(), [...thirds].sort(), "places 5-6 are the thirds");
assert.deepEqual([...rest.slice(2)].sort(), [...fourths].sort(), "places 7-8 are the fourths");

// The final ridden: places 1-4 are filled.
const finalStored = play("final", finalists, "all");
stored.set("nation-fours-final", finalStored);
const all = competitionPlaces(input(stored));
assert.ok(all.every((p) => p.nation));
assert.equal(new Set(all.map((p) => p.nation)).size, 8);
assert.deepEqual(
  all
    .slice(0, 4)
    .map((p) => p.nation)
    .sort(),
  [...finalists].sort(),
);
assert.equal(getEventFormat("four-team").heats.length, 20);

// Locks: a semifinal cannot be taken back once the final has started.
const semiFixture = fixture("semi-1");
const started = new Map(stored);
assert.match(lockedReason(input(started), semiFixture)!, /Final has started/);
assert.equal(lockedReason(input(started), fixture("final")), null);

// A final that is saved but has no heat is not a lock; it is the one to drop.
const idle = new Map(stored);
idle.set("nation-fours-final", play("final", finalists, 0));
assert.equal(lockedReason(input(idle), semiFixture), null);
assert.deepEqual(idleDependents(input(idle), semiFixture), ["nation-fours-final"]);
assert.deepEqual(idleDependents(input(started), semiFixture), []);

// Pairs: one match gives all eight places.
const pairsDef = NATION_EVENT_DEFINITIONS.find((d) => d.id === "nation-pairs")!;
const pairsFixtures = NATION_EVENT_FIXTURES.filter((f) => f.competitionId === "nation-pairs");
const pairsFixture = pairsFixtures[0]!;
const pairsNations = resolveNations(
  { definition: pairsDef, fixtures: pairsFixtures, leagueOrder: null, stored: new Map() },
  pairsFixture,
)!;
const pairsStored = newStoredTeamEvent({
  fixture: pairsFixture,
  attempt: 0,
  luck: 1,
  nations: pairsNations,
  nationSquads: Object.fromEntries(
    pairsNations.map((c) => [c, autoPickSquad(c, squadKindOf("nation-pairs"))]),
  ),
});
pairsStored.heats = finishEvent(eventSetupOf(pairsStored, pairsFixture), []);
const pairsPlaces = competitionPlaces({
  definition: pairsDef,
  fixtures: pairsFixtures,
  leagueOrder: null,
  stored: new Map([[pairsFixture.id, pairsStored]]),
});
assert.equal(new Set(pairsPlaces.map((p) => p.nation)).size, 8);

console.log("check-team-event-resolve: OK");
