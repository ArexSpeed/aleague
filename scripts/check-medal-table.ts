import assert from "node:assert/strict";

import { buildMedalTable, type PlaceEntry } from "../sports/speedway/sim/history/medals";

const entry = (holderId: string, place: number, season = "1"): PlaceEntry => ({
  season,
  competitionId: "cup-cup",
  holderId,
  place,
});

const table = buildMedalTable([
  entry("A", 1),
  entry("B", 2),
  entry("C", 3),
  entry("D", 4),
  entry("B", 1, "2"),
  entry("A", 2, "2"),
  // Two 3rd places in one season (SuperCup).
  entry("C", 3, "2"),
  entry("E", 3, "2"),
]);

assert.deepEqual(
  table.map((row) => [row.holderId, row.pos, row.gold, row.silver, row.bronze, row.total]),
  [
    ["A", 1, 1, 1, 0, 2],
    ["B", 1, 1, 1, 0, 2],
    ["C", 3, 0, 0, 2, 2],
    ["E", 4, 0, 0, 1, 1],
  ],
);
assert.deepEqual(buildMedalTable([entry("D", 4)]), []);
console.log("medal table: ok");
