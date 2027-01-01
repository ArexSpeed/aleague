import assert from "node:assert/strict";

import { headToHead, meetings } from "../sports/speedway/sim/history/versus";

const match = (season: string, homeId: string, awayId: string, home: number, away: number) => ({
  season,
  competitionId: "cup-cup",
  id: `${season}-${homeId}-${awayId}`,
  homeId,
  awayId,
  homeScore: home,
  awayScore: away,
});

const result = headToHead(
  [
    match("1", "A", "B", 50, 40),
    match("1", "B", "A", 48, 42),
    match("2", "B", "A", 45, 45),
    match("2", "A", "C", 60, 30),
  ],
  "A",
  "B",
);
assert.deepEqual(
  [result.winsA, result.draws, result.winsB, result.pointsA, result.pointsB],
  [1, 1, 1, 137, 133],
);
assert.deepEqual(
  result.matches.map((item) => item.season),
  ["2", "1", "1"],
);

const stage = {
  season: "1",
  competitionId: "tournaments-fours",
  id: "r1-1",
  rows: [
    { teamId: "B", position: 1, points: 12 },
    { teamId: "A", position: 3, points: 5 },
  ],
};
assert.equal(meetings([stage], "A", "B")[0]!.a.position, 3);
assert.deepEqual(meetings([stage], "A", "C"), []);
console.log("head to head: ok");
