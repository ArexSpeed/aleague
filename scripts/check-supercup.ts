/** SuperCup qualification (docs/competitions/supercup.md). Pure: no database. */
import assert from "node:assert/strict";

import { SUPERCUP_DEFINITION as def } from "@/sports/speedway/data/season";
import {
  resolveSuperCupField,
  type QualificationInputs,
} from "@/sports/speedway/sim/supercup/field";

const list = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const base: QualificationInputs = {
  leagues: {
    "east-gold": list("eg", 8),
    "west-gold": list("wg", 8),
    "east-silver": list("es", 8),
    "west-silver": list("ws", 8),
  },
  defender: "holder",
  cup: ["cup1", "cup2", "cup3", "cup4"],
  regio: list("regio", 8),
  pairs: "pairs",
  fours: "fours",
  ranking: list("rank", 20),
};

const resolve = (patch: Partial<QualificationInputs> = {}) =>
  resolveSuperCupField(def, { ...base, ...patch });
const clubs = (field: ReturnType<typeof resolve>) => field.places.map((place) => place.clubId);
const filled = (field: ReturnType<typeof resolve>) =>
  field.places.filter((place) => place.status === "filled").map((place) => place.clubId);

// (a) No duplicates.
const full = resolve();
assert.ok(full.complete);
assert.equal(new Set(clubs(full)).size, 16);
assert.deepEqual(filled(full), []);
assert.deepEqual(resolve(), full, "deterministic");

// (b) The East Gold champion also won the Cup and Fours: two free places, Gold runners-up fill them.
const doubled = resolve({ cup: ["eg1", "cup2", "cup3", "cup4"], fours: "eg1" });
assert.deepEqual(doubled.places[0]!.reasons, ["East Gold champion", "Cup winner", "Fours winner"]);
assert.deepEqual(filled(doubled), ["eg2", "wg2"]);
assert.ok(doubled.complete);

// (c) No holder in the first season.
const first = resolve({ defender: null });
assert.deepEqual(filled(first), ["eg2"]);
assert.ok(first.complete);

// (d) Reserve used up to the ranking.
const many = resolve({ defender: null, regio: Array(8).fill("eg1") });
assert.deepEqual(filled(many), [
  "eg2",
  "wg2",
  "eg3",
  "wg3",
  "cup2",
  "cup3",
  "cup4",
  "rank1",
  "rank2",
]);

// (e) A missing source: pending, nothing filled from the reserve.
const waiting = resolve({ defender: null, pairs: undefined, regio: [] });
assert.ok(!waiting.complete);
assert.deepEqual(filled(waiting), []);
assert.deepEqual(waiting.missing, ["Regio winners", "Pairs winner"]);

console.log("check-supercup: OK");
