import assert from "node:assert/strict";

import type { Fixture } from "../sports/speedway/data/schema";
import { FIXTURE_BY_ID } from "../sports/speedway/sim/match-setup";
import type { StoredMatch } from "../sports/speedway/sim/results-store";
import {
  computeRiderStats,
  isTournamentsFixture,
  tournamentsTag,
} from "../sports/speedway/sim/stats";

const fixture = (id: string, competitionId: string): Fixture => ({
  id,
  competitionId,
  stage: "test",
  group: "1",
  matchday: 1,
  week: 1,
  homeId: "H",
  awayId: "A",
});

// Synthetic match: one heat, one rider on the home side.
const match = (fixtureId: string, riderId: string, points: number): StoredMatch =>
  ({
    fixtureId,
    heats: [{ riders: [{ riderId, side: "home", points, bonus: false, position: 1 }] }],
  }) as unknown as StoredMatch;

const FIXTURES = [
  fixture("t-pairs", "tournaments-pairs"),
  fixture("t-fours", "tournaments-fours"),
  fixture("t-regio", "tournaments-regio"),
  fixture("n-pairs", "nation-pairs"),
];
for (const f of FIXTURES) FIXTURE_BY_ID.set(f.id, f);

const matches = {
  "t-pairs": match("t-pairs", "rp", 3),
  "t-fours": match("t-fours", "rf", 2),
  "t-regio": match("t-regio", "rr", 1),
  "n-pairs": match("n-pairs", "rn", 3),
};
const riders = (competition: string) => [
  ...computeRiderStats(matches, isTournamentsFixture(tournamentsTag(competition))).keys(),
];

// 1. Tags are separate: each tournament counts only its own match.
assert.deepEqual(riders("pairs"), ["rp"]);
assert.deepEqual(riders("fours"), ["rf"]);
assert.deepEqual(riders("regio"), ["rr"]);

// 2. tournaments-pairs does not mix with nation-pairs (exact tag, no suffix match).
assert.equal(tournamentsTag("pairs"), "tournaments-pairs");
assert.deepEqual(
  FIXTURES.filter(isTournamentsFixture("tournaments-pairs")).map((f) => f.id),
  ["t-pairs"],
);
assert.ok(!riders("pairs").includes("rn"));
assert.equal(
  computeRiderStats({ "n-pairs": matches["n-pairs"] }, isTournamentsFixture("tournaments-pairs"))
    .size,
  0,
);

// 3. Tournament matches do not leak into the league (default filter).
assert.equal(computeRiderStats(matches).size, 0);

// 4. No match yet = nothing counted (the view shows the empty state).
assert.equal(computeRiderStats({}, isTournamentsFixture("tournaments-pairs")).size, 0);

// 5. Numbers of the counted rider.
const rp = computeRiderStats(matches, isTournamentsFixture("tournaments-pairs")).get("rp")!;
assert.equal(rp.points, 3);
assert.equal(rp.matches, 1);
assert.equal(rp.home.heats, 1);
assert.equal(rp.away.heats, 0);

console.log("tournaments stats OK");
