import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { eventShirtNumber, PAIRS_6 } from "../sports/speedway/engine/v1/event";

/** The heat table of pairs-6 against docs/match-format/pairs-6.md and its invariants. Run from the repo root. */

const rows = readFileSync("docs/match-format/pairs-6.md", "utf8")
  .split("\n")
  .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
  .filter((c) => c.length === 6 && /^\d+$/.test(c[0]!));
assert.equal(rows.length, 15);
assert.equal(PAIRS_6.heats.length, 17);

const meetings = new Set<string>();
const rides = new Map<number, number>();
rows.forEach((row, i) => {
  const gates = PAIRS_6.heats[i]!.gates as readonly { team: number; slot: number }[];
  const shirts = gates.map((g) => eventShirtNumber(PAIRS_6, g.team, g.slot));
  assert.deepEqual(shirts, row.slice(2).map(Number), `heat ${i + 1}`);
  const pairs = [...new Set(gates.map((g) => g.team))].sort();
  assert.equal(pairs.length, 2, `heat ${i + 1}: two pairs`);
  meetings.add(pairs.join("-"));
  for (const shirt of shirts) rides.set(shirt, (rides.get(shirt) ?? 0) + 1);
});
assert.equal(meetings.size, 15, "every pair meets every other pair once");
assert.equal(rides.size, 12);
assert.ok([...rides.values()].every((n) => n === 5), "every starter rides 5 times");

console.log("check-pairs-6-format OK");
