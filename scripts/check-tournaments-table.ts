import assert from "node:assert/strict";

import {
  rankTournamentsTable,
  type TournamentsTableInput,
} from "../sports/speedway/sim/tournaments-table";

const club = (
  clubId: string,
  seed: number,
  range: TournamentsTableInput["range"],
  points = 0,
): TournamentsTableInput => ({
  clubId,
  seed,
  range,
  games: 0,
  points,
});

// 1. Nothing played: no places, order by the club ranking.
const start = rankTournamentsTable([club("b", 1, null), club("a", 0, null)]);
assert.deepEqual(
  start.map((r) => [r.clubId, r.place]),
  [
    ["a", null],
    ["b", null],
  ],
);

// 2. Ranges: top range first, inside a range by points then ranking, labels only for open ranges.
const rows = rankTournamentsTable([
  club("low", 2, { from: 5, to: 16 }, 3),
  club("high", 0, { from: 5, to: 16 }, 5),
  club("top", 1, { from: 1, to: 4 }),
  club("final", 3, { from: 2, to: 2 }),
]);
assert.deepEqual(
  rows.map((r) => r.clubId),
  ["top", "final", "high", "low"],
);
assert.deepEqual(
  rows.map((r) => r.place),
  [1, 2, 5, 6],
);
assert.deepEqual(
  rows.map((r) => r.decided),
  [false, true, false, false],
);
assert.deepEqual(
  rows.map((r) => r.rangeLabel),
  ["1–4", "", "5–16", "5–16"],
);

console.log("tournaments table OK");
