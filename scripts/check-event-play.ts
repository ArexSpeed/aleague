import assert from "node:assert/strict";

import type { EngineRider } from "../sports/speedway/engine/v1";
import {
  classifyEvent,
  eventPlaces,
  eventSquadSize,
  eventStarts,
  eventTotals,
  finishEvent,
  FOUR_TEAM,
  PAIRS_8,
  playEventHeat,
  setEventHeat,
  eventHelmet,
  type EventFormat,
  type EventHeatRider,
  type EventPlayedHeat,
  type EventSetup,
} from "../sports/speedway/engine/v1/event";

/**
 * Playing and classifying multi-team matches (engine/v1/event). Synthetic riders: a lower team index and a
 * lower slot are stronger, so the tables have a clear order.
 */

const conditions = { trackLength: 350, surface: "medium", weather: "sun" } as const;

function setupOf(format: EventFormat, seed: string): EventSetup {
  const teams = Array.from({ length: format.teams }, (_, team) =>
    Array.from({ length: eventSquadSize(format) }, (_, slot): EngineRider => {
      const level = 85 - team * 2 - slot * 3;
      return {
        id: `t${team}s${slot + 1}`,
        strength: level,
        technique: level,
        fighting: level,
        reflex: level,
        condition: level,
        form: 100,
      };
    }),
  );
  return { seed, conditions, format, teams };
}

/** Heat made by hand: `entries` are [team, position] in gate order, the rider id is `t<team>g<gate>`. */
function craft(format: EventFormat, number: number, entries: [number, number][]): EventPlayedHeat {
  const riders = entries.map(([team, position], i): EventHeatRider => ({
    riderId: `t${team}g${i + 1}`,
    team,
    slot: 1,
    gate: i + 1,
    helmet: "red",
    laps: [],
    time: null,
    position,
    points: format.pointsByPosition[position - 1]!,
  }));
  const teamPoints = Array.from({ length: format.teams }, () => 0);
  for (const r of riders) teamPoints[r.team]! += r.points;
  return { number, nominated: false, source: "set", time: null, teamPoints, riders };
}

for (const format of [FOUR_TEAM, PAIRS_8]) {
  const setup = setupOf(format, "check-1");
  const heats = finishEvent(setup);
  const tag = format.id;

  // Everything is deterministic and incremental play equals finishing.
  assert.deepEqual(finishEvent(setup), heats, `${tag}: same seed, same match`);
  assert.notDeepEqual(
    finishEvent(setupOf(format, "check-2")),
    heats,
    `${tag}: other seed, other match`,
  );
  const stepwise: EventPlayedHeat[] = [];
  for (let i = 0; i < format.heats.length; i++) stepwise.push(playEventHeat(setup, stepwise));
  assert.deepEqual(stepwise, heats, `${tag}: heat by heat equals finishEvent`);
  assert.equal(heats.length, format.heats.length);

  // Every heat: 4 different riders, positions 1-4 once, helmets by gate.
  for (const heat of heats) {
    for (const r of heat.riders) {
      assert.equal(
        r.helmet,
        eventHelmet(format, r.gate, r.team),
        `${tag} heat ${heat.number}: helmet`,
      );
    }
    assert.equal(heat.riders.length, 4);
    assert.equal(
      new Set(heat.riders.map((r) => r.riderId)).size,
      4,
      `${tag} heat ${heat.number}: riders`,
    );
    assert.deepEqual(
      heat.riders.map((r) => r.position).sort(),
      [1, 2, 3, 4],
      `${tag} heat ${heat.number}: positions`,
    );
    assert.deepEqual(
      heat.riders.map((r) => r.gate),
      [1, 2, 3, 4],
    );
    assert.equal(heat.nominated, format.heats[heat.number - 1]!.rankAfter !== undefined);
  }

  // Points: a heat gives the same sum, the table counts only the planned heats.
  const perHeat = format.pointsByPosition.reduce((a, b) => a + b, 0);
  const table = classifyEvent(format, heats);
  assert.equal(
    table.reduce((sum, row) => sum + row.points, 0),
    perHeat * format.tableHeats,
    `${tag}: table points`,
  );
  assert.equal(
    eventTotals(setup, heats).reduce((a, b) => a + b, 0),
    perHeat * format.heats.length,
    `${tag}: all points`,
  );
  assert.deepEqual(
    table.map((row) => row.position),
    Array.from({ length: format.teams }, (_, i) => i + 1),
  );
  assert.equal(new Set(table.map((row) => row.team)).size, format.teams);

  // The table does not move because of the extra heats.
  assert.deepEqual(classifyEvent(format, heats.slice(0, format.tableHeats)), table);
}

// Fours: heats 17-20 are the riders ranked inside their team after heat 16.
{
  const setup = setupOf(FOUR_TEAM, "fours-nominated");
  const heats = finishEvent(setup);
  for (let number = 17; number <= 20; number++) {
    const def = FOUR_TEAM.heats[number - 1]!;
    assert.equal(def.rankAfter, 16);
    const heat = heats[number - 1]!;
    def.gates.forEach((gate, i) => {
      assert.ok("rank" in gate);
      // Independent ranking of the starters of the team after heat 16.
      const rows = [1, 2, 3, 4].map((slot) => {
        const id = setup.teams[gate.team]![slot - 1]!.id;
        const mine = heats.slice(0, 16).flatMap((h) => h.riders.filter((r) => r.riderId === id));
        const count = (p: number) => mine.filter((r) => r.position === p).length;
        return { slot, points: mine.reduce((s, r) => s + r.points, 0), c: [1, 2, 3, 4].map(count) };
      });
      rows.sort(
        (a, b) =>
          b.points - a.points ||
          b.c[0]! - a.c[0]! ||
          b.c[1]! - a.c[1]! ||
          b.c[2]! - a.c[2]! ||
          b.c[3]! - a.c[3]! ||
          a.slot - b.slot,
      );
      const rider = heat.riders[i]!;
      assert.equal(rider.team, gate.team);
      assert.equal(rider.slot, rows[gate.rank - 1]!.slot, `fours heat ${number} gate ${i + 1}`);
    });
  }
  // Before heat 16 is ridden eventStarts is a projection, not an error.
  assert.equal(eventStarts(setup, heats.slice(0, 5), 17).length, 4);
}

// Pairs: heat 29 is places 3 and 4 of the table, heat 30 places 1 and 2.
{
  const setup = setupOf(PAIRS_8, "pairs-extra");
  const heats = finishEvent(setup);
  const table = classifyEvent(PAIRS_8, heats).map((row) => row.team);
  const teamsOf = (n: number) => new Set(heats[n - 1]!.riders.map((r) => r.team));
  assert.deepEqual(teamsOf(29), new Set([table[2], table[3]]));
  assert.deepEqual(teamsOf(30), new Set([table[0], table[1]]));
  assert.equal(PAIRS_8.heats[28]!.rankAfter, 28);

  const places = eventPlaces(PAIRS_8, heats);
  assert.ok(places.complete);
  assert.deepEqual([...places.order].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  // The winner of an extra heat (more heat points) takes the better place of the two.
  const winner = (n: number) => {
    const [a, b] = [...teamsOf(n)];
    return heats[n - 1]!.teamPoints[a!]! > heats[n - 1]!.teamPoints[b!]! ? a : b;
  };
  assert.equal(places.order[0], winner(30));
  assert.equal(places.order[2], winner(29));
  assert.deepEqual(places.order.slice(4), table.slice(4));
  assert.equal(eventPlaces(PAIRS_8, heats.slice(0, 28)).complete, false);
}

// Setting a heat by hand.
{
  const setup = setupOf(PAIRS_8, "by-hand");
  const heat = setEventHeat(setup, [], [2, 1, 4, 3]);
  assert.equal(heat.source, "set");
  assert.equal(heat.time, null);
  assert.deepEqual(
    heat.riders.map((r) => r.points),
    [3, 4, 0, 2],
  );
  assert.throws(() => setEventHeat(setup, [], [1, 1, 2, 3]));
  assert.throws(() => playEventHeat(setup, finishEvent(setup)));
}

// A substitute scores for himself and takes the gate of the planned rider.
{
  const base = setupOf(PAIRS_8, "subs");
  const reserve = base.teams[0]![2]!;
  const setup: EventSetup = {
    ...base,
    substitutions: { 1: { 1: { rider: reserve, kind: "normal" } } },
  };
  const heat = playEventHeat(setup, []);
  assert.equal(heat.riders[0]!.riderId, reserve.id);
  assert.equal(heat.riders[0]!.substitution, "normal");
  assert.equal(heat.riders[0]!.slot, 1);
}

// Tie-break, fours: equal points, the team with more wins is higher.
{
  const heats = [
    craft(FOUR_TEAM, 1, [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ]),
    craft(FOUR_TEAM, 2, [
      [0, 4],
      [1, 3],
      [2, 1],
      [3, 2],
    ]),
  ];
  const table = classifyEvent(FOUR_TEAM, heats);
  assert.deepEqual(
    table.map((r) => r.points),
    [4, 3, 3, 2],
  );
  assert.deepEqual(
    table.map((r) => r.team),
    [2, 0, 1, 3],
  );
}

// Tie-break, fours: everything equal, the position in heat 20 decides (not the team letter).
{
  const heats = Array.from({ length: 20 }, (_, i) =>
    craft(
      FOUR_TEAM,
      i + 1,
      [0, 1, 2, 3].map((team): [number, number] => [team, ((team + i + 1 + 3) % 4) + 1]),
    ),
  );
  const table = classifyEvent(FOUR_TEAM, heats);
  assert.deepEqual(
    table.map((r) => r.points),
    [30, 30, 30, 30],
  );
  assert.deepEqual(
    table.map((r) => r.team),
    [1, 2, 3, 0],
  );
  // Heat 20 not ridden yet: the letter decides.
  assert.deepEqual(classifyEvent(FOUR_TEAM, heats.slice(0, 19)).map((r) => r.team).length, 4);
}

// Tie-break, pairs: the meetings of the tied pairs decide before the number of wins.
{
  const heats = [
    craft(PAIRS_8, 1, [
      [5, 1],
      [4, 3],
      [5, 2],
      [4, 4],
    ]),
    craft(PAIRS_8, 2, [
      [4, 1],
      [6, 3],
      [4, 2],
      [6, 4],
    ]),
    craft(PAIRS_8, 3, [
      [7, 1],
      [5, 3],
      [7, 2],
      [5, 4],
    ]),
  ];
  const table = classifyEvent(PAIRS_8, heats);
  assert.deepEqual(
    table.map((r) => r.points),
    [9, 9, 7, 2, 0, 0, 0, 0],
  );
  // Pairs 4 and 5 (indexes) are level; pair 5 beat pair 4 when they met.
  assert.deepEqual(
    table.slice(0, 4).map((r) => r.team),
    [5, 4, 7, 6],
  );
}

console.log("OK: event play (heats, nominated heats, extra heats, places, tie-breaks)");
