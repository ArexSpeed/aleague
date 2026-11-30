import assert from "node:assert/strict";

import {
  classifyRegioMatch,
  type RegioHeatResult,
  type RegioMatchResult,
} from "../sports/speedway/sim/regio/match-result";
import { rankRegioGroup } from "../sports/speedway/sim/regio/table";

/** A heat between two clubs: [club, points, first places]. */
const heat = (a: [string, number, number?], b: [string, number, number?]): RegioHeatResult => ({
  clubs: [
    { clubId: a[0], points: a[1], firstPlaces: a[2] ?? 0 },
    { clubId: b[0], points: b[1], firstPlaces: b[2] ?? 0 },
  ],
});

const match = (
  fixtureId: string,
  participants: string[],
  heats: RegioHeatResult[],
): RegioMatchResult => ({ fixtureId, group: 1, round: "r1", participants, heats });

const places = (m: RegioMatchResult) => classifyRegioMatch(m).map((r) => r.clubId);

// 1. Plain classification: by heat points, match points 3-2-1-0.
const plain = classifyRegioMatch(
  match("m", ["A", "B", "C", "D"], [heat(["A", 5], ["B", 2]), heat(["C", 3], ["D", 1])]),
);
assert.deepEqual(
  plain.map((r) => [r.clubId, r.place, r.points, r.matchPoints]),
  [
    ["A", 1, 5, 3],
    ["C", 2, 3, 2],
    ["B", 3, 2, 1],
    ["D", 4, 1, 0],
  ],
);

// 2. Two clubs level: the heat they rode against each other decides (A beats B 4-2).
assert.deepEqual(
  places(
    match(
      "m",
      ["A", "B", "C", "D"],
      [
        heat(["A", 4], ["B", 2]),
        heat(["A", 2], ["C", 4]),
        heat(["B", 4], ["D", 2]),
        heat(["C", 3], ["D", 3]),
      ],
    ),
  ),
  ["C", "A", "B", "D"],
);

// 3. Three clubs in a cycle (direct points all equal): more first places, then the fixture order.
assert.deepEqual(
  places(
    match(
      "m",
      ["C", "B", "A", "D"],
      [
        heat(["A", 5, 1], ["B", 1]),
        heat(["B", 5, 1], ["C", 1]),
        heat(["C", 5, 1], ["A", 1]),
        heat(["D", 0], ["A", 0, 1]),
      ],
    ),
  ),
  ["A", "C", "B", "D"],
);

// 4. Three clubs level, one beats both others directly; the other two are level again and fall to the fixture order.
assert.deepEqual(
  places(
    match(
      "m",
      ["A", "C", "B", "D"],
      [
        heat(["A", 5], ["B", 1]),
        heat(["A", 5], ["C", 1]),
        heat(["B", 3], ["C", 3]),
        heat(["D", 0], ["B", 6]),
        heat(["D", 0], ["C", 6]),
      ],
    ),
  ),
  ["A", "C", "B", "D"],
);

// 5. A club that is not in the match is an error.
assert.throws(
  () => classifyRegioMatch(match("m", ["A", "B", "C", "D"], [heat(["A", 1], ["Z", 1])])),
  /not in the match/,
);

// 6. Group table: nothing played = order of `order`, all zeros.
const clubs = ["a", "b", "c", "d", "e", "f"].map((clubId, order) => ({ clubId, order }));
const empty = rankRegioGroup([...clubs].reverse(), []);
assert.deepEqual(
  empty.map((r) => [r.clubId, r.place, r.games, r.matchPoints, r.heatPoints]),
  clubs.map((c, i) => [c.clubId, i + 1, 0, 0, 0]),
);

// 7. Group table with two matches. a and b are level on 5 match points: the direct heat (b 5, a 1) puts b first
//    although a has more heat points. d/f and c/e are split by heat points.
const m1 = match(
  "m1",
  ["a", "b", "c", "d"],
  [heat(["a", 1], ["b", 5]), heat(["a", 5], ["c", 1]), heat(["c", 2], ["d", 3])],
);
const m2 = match("m2", ["b", "a", "e", "f"], [heat(["b", 5], ["e", 1]), heat(["a", 5], ["f", 2])]);
assert.deepEqual(places(m1), ["a", "b", "d", "c"]);
assert.deepEqual(places(m2), ["b", "a", "f", "e"]);

const table = rankRegioGroup(clubs, [m1, m2]);
assert.deepEqual(
  table.map((r) => r.clubId),
  ["b", "a", "d", "f", "c", "e"],
);
assert.deepEqual(
  table.map((r) => [r.place, r.games, r.matchPoints, r.heatPoints]),
  [
    [1, 2, 5, 10],
    [2, 2, 5, 11],
    [3, 1, 1, 3],
    [4, 1, 1, 2],
    [5, 1, 0, 3],
    [6, 1, 0, 1],
  ],
);

// 8. Without the direct-heat rule a would be first (more heat points): the rule really decides.
assert.ok(
  table.find((r) => r.clubId === "a")!.heatPoints > table.find((r) => r.clubId === "b")!.heatPoints,
);

// 9. A club outside the group is an error.
assert.throws(
  () => rankRegioGroup(clubs, [match("x", ["a", "b", "c", "z"], [heat(["a", 1], ["z", 1])])]),
  /not in the group/,
);

console.log("regio table OK");
