import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  eventHeatCount,
  eventSeatOfShirt,
  eventShirtNumber,
  eventSquadSize,
  eventHelmet,
  type EventFormat,
  type EventGate,
} from "../sports/speedway/engine/v1/event/format";
import {
  EVENT_FORMATS,
  FOUR_TEAM,
  getEventFormat,
  PAIRS_8,
} from "../sports/speedway/engine/v1/event/formats";
import { teamEventFormatSchema } from "../sports/speedway/types/team-event";

/**
 * Invariants of the multi-team formats (docs/match-format/four-team.md and pairs-8.md). Run from the repo
 * root: the heat tables are also compared with the tables of the documents, so data and docs cannot drift.
 */

const isPlanned = (gate: EventGate): gate is { team: number; slot: number } =>
  "team" in gate && "slot" in gate;

/** Shirt number of every gate of the planned heats (1..tableHeats). Throws on a ranked gate. */
function shirtsOf(format: EventFormat, heat: number): number[] {
  return format.heats[heat - 1]!.gates.map((gate) => {
    assert.ok(isPlanned(gate), `${format.id} heat ${heat}: planned gate expected`);
    return eventShirtNumber(format, gate.team, gate.slot);
  });
}

/** Numeric table rows of a document: the first cell is the heat number. */
function docRows(path: string, cells: number): string[][] {
  return readFileSync(path, "utf8")
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((c) => c.trim()),
    )
    .filter((c) => c.length === cells && /^\d+$/.test(c[0]!));
}

// Registry and ids match the definitions (types/team-event.ts).
assert.deepEqual(Object.keys(EVENT_FORMATS).sort(), [...teamEventFormatSchema.options].sort());
assert.equal(getEventFormat("four-team"), FOUR_TEAM);
assert.throws(() => getEventFormat("nope"), /Unknown event format/);

// Numbering: starters team by team, reserves after them, and back.
for (const format of Object.values(EVENT_FORMATS)) {
  const seen = new Set<number>();
  for (let team = 0; team < format.teams; team++) {
    for (let slot = 1; slot <= eventSquadSize(format); slot++) {
      const shirt = eventShirtNumber(format, team, slot);
      assert.ok(!seen.has(shirt), `${format.id}: shirt ${shirt} twice`);
      seen.add(shirt);
      assert.deepEqual(eventSeatOfShirt(format, shirt), { team, slot });
    }
  }
  assert.equal(seen.size, format.teams * eventSquadSize(format));
}
assert.deepEqual(
  [0, 1, 2, 3].map((t) => eventShirtNumber(FOUR_TEAM, t, 5)),
  [17, 18, 19, 20],
);
assert.deepEqual(
  [0, 7].map((t) => eventShirtNumber(PAIRS_8, t, 3)),
  [17, 24],
);

// ---- four-team: 20 heats
assert.equal(eventHeatCount(FOUR_TEAM), 20);
assert.deepEqual(FOUR_TEAM.pointsByPosition, [3, 2, 1, 0]);
const fourRides = new Map<number, number>();
const fourGates = new Map<number, Set<number>>();
FOUR_TEAM.heats.forEach((heat, i) => {
  const number = i + 1;
  if (number <= 16) {
    const teams = heat.gates.map((g) => (g as { team: number }).team);
    assert.deepEqual([...teams].sort(), [0, 1, 2, 3], `heat ${number}: one rider per team`);
    heat.gates.forEach((gate, g) => {
      const shirt = shirtsOf(FOUR_TEAM, number)[g]!;
      const used = fourGates.get(shirt) ?? new Set<number>();
      assert.ok(!used.has(g), `shirt ${shirt}: gate ${g + 1} used twice`);
      fourGates.set(shirt, used.add(g));
      assert.ok(isPlanned(gate));
    });
    for (const shirt of shirtsOf(FOUR_TEAM, number)) {
      assert.ok(shirt <= 16, `heat ${number}: the reserve is not in the table`);
      fourRides.set(shirt, (fourRides.get(shirt) ?? 0) + 1);
    }
  } else {
    assert.equal(heat.rankAfter, 16, `heat ${number}: ranking after heat 16`);
    const ranks = new Set(heat.gates.map((g) => (g as { rank: number }).rank));
    assert.deepEqual([...ranks], [21 - number], `heat ${number}: rank ${21 - number}`);
    const teams = heat.gates.map((g) => (g as { team: number }).team).sort();
    assert.deepEqual(teams, [0, 1, 2, 3], `heat ${number}: every team once`);
  }
});
assert.equal(fourRides.size, 16);
assert.ok(
  [...fourGates.values()].every((gates) => gates.size === 4),
  "every starter rides once from each gate in 1-16",
);
assert.ok(
  [...fourRides.values()].every((n) => n === 4),
  "every starter rides 4 times in 1-16",
);
// Each team gets every rank (4th, 3rd, 2nd, 1st) exactly once.
for (let team = 0; team < 4; team++) {
  const ranks = FOUR_TEAM.heats
    .slice(16)
    .map((h) => h.gates.find((g) => (g as { team: number }).team === team) as { rank: number })
    .map((g) => g.rank)
    .sort();
  assert.deepEqual(ranks, [1, 2, 3, 4], `team ${team} ranks`);
}
// Nominated heats against the document (heats 17-20 list the team letter of each gate).
const doc4 = docRows("docs/match-format/four-team.md", 5);
const numeric4 = doc4.filter((r) => r.slice(1).every((c) => /^\d+$/.test(c)));
assert.equal(numeric4.length, 16);
numeric4.forEach((row, i) =>
  assert.deepEqual(shirtsOf(FOUR_TEAM, i + 1), row.slice(1).map(Number), `four-team heat ${i + 1}`),
);
const letters = (readFileSync("docs/match-format/four-team.md", "utf8").match(
  /^\| (1[7-9]|20)\s+\|.*$/gm,
) ?? []) as string[];
assert.equal(letters.length, 4);
letters.forEach((line, i) => {
  const teams = [...line.matchAll(/\(([A-D])\)/g)].map((m) => "ABCD".indexOf(m[1]!));
  assert.deepEqual(
    FOUR_TEAM.heats[16 + i]!.gates.map((g) => (g as { team: number }).team),
    teams,
    `four-team heat ${17 + i} teams`,
  );
});
assert.equal(FOUR_TEAM.helmets, "team");
assert.equal(PAIRS_8.helmets, "gate");
assert.deepEqual(
  [0, 1, 2, 3].map((t) => eventHelmet(FOUR_TEAM, 3, t)),
  ["red", "blue", "white", "yellow"],
);
assert.deepEqual(
  [1, 2, 3, 4].map((g) => eventHelmet(PAIRS_8, g, 5)),
  ["red", "white", "blue", "yellow"],
);
assert.equal(FOUR_TEAM.tieBreak, "leaders-heat");
assert.equal(PAIRS_8.tieBreak, "direct-meetings");
assert.equal(FOUR_TEAM.substitutions.tactical?.trailingBy, 6);
assert.equal(FOUR_TEAM.substitutions.tactical?.fromHeat, 5);

// ---- pairs-8: 28 + 2 heats
assert.equal(eventHeatCount(PAIRS_8), 30);
assert.equal(PAIRS_8.tableHeats, 28);
assert.deepEqual(PAIRS_8.pointsByPosition, [4, 3, 2, 0]);
assert.equal(
  PAIRS_8.pointsByPosition.reduce((a, b) => a + b, 0),
  9,
);
assert.equal(PAIRS_8.substitutions.tactical, null);
const meetings = new Set<string>();
const pairRides = new Map<number, number>();
for (let n = 1; n <= 28; n++) {
  const gates = PAIRS_8.heats[n - 1]!.gates.map((g) => g as { team: number; slot: number });
  const [a, b, c, d] = gates as [
    (typeof gates)[0],
    (typeof gates)[0],
    (typeof gates)[0],
    (typeof gates)[0],
  ];
  assert.ok(a.team === c.team && b.team === d.team && a.team !== b.team, `heat ${n}: two pairs`);
  assert.deepEqual([a.slot, c.slot], [1, 2], `heat ${n}: first pair slots`);
  assert.deepEqual([b.slot, d.slot], [1, 2], `heat ${n}: second pair slots`);
  meetings.add([a.team, b.team].sort().join("-"));
  for (const shirt of shirtsOf(PAIRS_8, n)) {
    assert.ok(shirt <= 16, `heat ${n}: the reserve is not in the table`);
    pairRides.set(shirt, (pairRides.get(shirt) ?? 0) + 1);
  }
}
assert.equal(meetings.size, 28, "every pair meets every other pair exactly once");
assert.equal(pairRides.size, 16);
assert.ok(
  [...pairRides.values()].every((n) => n === 7),
  "every starter rides 7 times",
);
// Against the document: pair numbers 1-8 = index 0-7.
const doc8 = docRows("docs/match-format/pairs-8.md", 6);
assert.equal(doc8.length, 28);
doc8.forEach((row, i) => {
  const [first, second] = row[1]!.split("-").map((x) => Number(x.trim()) - 1);
  const gates = PAIRS_8.heats[i]!.gates as readonly { team: number }[];
  assert.deepEqual([gates[0]!.team, gates[1]!.team], [first, second], `pairs heat ${i + 1} pairs`);
  assert.deepEqual(shirtsOf(PAIRS_8, i + 1), row.slice(2).map(Number), `pairs heat ${i + 1}`);
});
// Extra heats: 3rd place (places 3 and 4), then 1st place (places 1 and 2), after the table of heat 28.
for (const [number, high, low] of [
  [29, 3, 4],
  [30, 1, 2],
] as const) {
  const heat = PAIRS_8.heats[number - 1]!;
  assert.equal(heat.rankAfter, 28);
  assert.deepEqual(heat.gates, [
    { place: high, slot: 1 },
    { place: low, slot: 1 },
    { place: high, slot: 2 },
    { place: low, slot: 2 },
  ]);
}

console.log("OK: event formats (four-team 20 heats, pairs-8 30 heats)");
