import assert from "node:assert/strict";

import type { EngineRider } from "../sports/speedway/engine/v1";
import {
  classifyEvent,
  eventShirtNumber,
  finishEvent,
  REGIO_4TEAM,
  type EventSetup,
} from "../sports/speedway/engine/v1/event";
import { classifyRegioMatch } from "../sports/speedway/sim/regio/match-result";

/**
 * The regio-4team format: the heat table matches docs/match-format/regio-4team.md and the engine orders the
 * clubs exactly like the Regio group table does (classifyRegioMatch), ties included.
 */

const format = REGIO_4TEAM;
assert.equal(format.heats.length, 18);

const rides = new Map<number, number>();
const meetings = new Map<string, number>();
for (const heat of format.heats) {
  const teams: number[] = [];
  for (const gate of heat.gates) {
    assert.ok("slot" in gate && "team" in gate);
    teams.push(gate.team);
    const shirt = eventShirtNumber(format, gate.team, gate.slot);
    rides.set(shirt, (rides.get(shirt) ?? 0) + 1);
  }
  const pair = [...new Set(teams)].sort();
  assert.equal(pair.length, 2, "two teams per heat");
  pair.forEach((team) => assert.equal(teams.filter((t) => t === team).length, 2));
  meetings.set(pair.join("-"), (meetings.get(pair.join("-")) ?? 0) + 1);
}
assert.equal(meetings.size, 6);
for (const count of meetings.values()) assert.equal(count, 3, "every pair of teams meets 3 times");
for (let shirt = 1; shirt <= 16; shirt++) {
  const expected = [1, 4, 6, 7, 9, 12, 13, 16].includes(shirt) ? 5 : 4;
  assert.equal(rides.get(shirt), expected, `rides of rider ${shirt}`);
}

const conditions = { trackLength: 350, surface: "medium", weather: "sun" } as const;

/** Equal riders, so that ties happen often. */
function setupOf(seed: string): EventSetup {
  const teams = Array.from({ length: 4 }, (_, team) =>
    Array.from({ length: 5 }, (_, slot): EngineRider => ({
      id: `t${team}s${slot + 1}`,
      strength: 75,
      technique: 75,
      fighting: 75,
      reflex: 75,
      condition: 75,
      form: 100,
    })),
  );
  return { seed, conditions, format, teams };
}

const clubIds = ["c0", "c1", "c2", "c3"];
let ties = 0;
for (let i = 0; i < 500; i++) {
  const setup = setupOf(`regio-${i}`);
  const heats = finishEvent(setup);
  const table = classifyEvent(format, heats);
  assert.equal(
    table.reduce((sum, row) => sum + row.points, 0),
    108,
  );
  if (new Set(table.map((row) => row.points)).size < 4) ties++;

  const expected = classifyRegioMatch({
    fixtureId: setup.seed,
    group: 1,
    round: "r1",
    participants: clubIds,
    heats: heats.map((heat) => {
      const [a, b] = [...new Set(heat.riders.map((r) => r.team))].map((team) => ({
        clubId: clubIds[team]!,
        points: heat.teamPoints[team]!,
        firstPlaces: heat.riders.filter((r) => r.team === team && r.position === 1).length,
      }));
      return { clubs: [a!, b!] };
    }),
  });
  assert.deepEqual(
    table.map((row) => clubIds[row.team]),
    expected.map((row) => row.clubId),
    setup.seed,
  );
}
assert.ok(ties > 0, "the sample must contain ties");

console.log(`regio-4team OK (500 matches, ${ties} with a tie)`);
