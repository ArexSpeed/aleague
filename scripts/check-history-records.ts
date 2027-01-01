import assert from "node:assert/strict";

import { buildRecords, type RecordData } from "../sports/speedway/sim/history/records";

const match = (id: string, homeScore: number, awayScore: number, season = "1") => ({
  season,
  competitionId: "cup-cup",
  id,
  homeId: "A",
  awayId: "B",
  homeScore,
  awayScore,
});
const line = (riderId: string, heats: number, points: number, season = "1") => ({
  season,
  riderId,
  heats,
  points,
  avgHeat: points / heats,
});

const data: RecordData = {
  places: [],
  matches: [match("m1", 50, 40), match("m2", 30, 60), match("m3", 45, 45, "2")],
  stages: [],
  riderGames: [
    { season: "1", riderId: "x", matchId: "m1", points: 14, bonus: 1 },
    // Not a match of this competition.
    { season: "1", riderId: "y", matchId: "other", points: 18, bonus: 0 },
  ],
  // y has the better average, but rode too few heats.
  teamLines: [line("x", 20, 40), line("y", 4, 12), line("x", 20, 50, "2")],
  individualLines: [],
};

const records = new Map(buildRecords(data, "team").map((record) => [record.id, record.entries]));

assert.equal(records.has("titles"), false);
assert.equal(records.get("biggest-win")![0]!.holderId, "B");
assert.equal(records.get("biggest-win")![0]!.text, "+30");
assert.equal(records.get("biggest-win")!.length, 2);
assert.deepEqual(
  records.get("rider-match-points")!.map((entry) => [entry.holderId, entry.text]),
  [["x", "14+1"]],
);
assert.deepEqual(
  records.get("rider-average")!.map((entry) => entry.text),
  ["2.500", "2.000"],
);
assert.equal(records.get("rider-career-points")![0]!.text, "90");
assert.deepEqual(buildRecords(data, "individual"), []);
console.log("history records: ok");
