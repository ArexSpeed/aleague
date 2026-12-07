import assert from "node:assert/strict";

import { gpSeasonTable } from "../sports/speedway/sim/grand-prix/table";
import { qualifyGpRiders } from "../sports/speedway/sim/grand-prix/qualify";

const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);

const national = ids("national", 8);
const gpe = ids("gpe", 16);

const nextSeason = qualifyGpRiders({
  previousTop3: ids("top", 3),
  nationalChampions: national,
  gpeRanking: gpe,
});
assert.equal(nextSeason.length, 16);
assert.equal(new Set(nextSeason.map((rider) => rider.riderId)).size, 16);
assert.ok(nextSeason.filter((rider) => rider.source === "gpe").every((rider) => (rider.gpeRank ?? 17) <= 5));

const oneOverlap = qualifyGpRiders({
  previousTop3: ["top-1", "top-2", "national-1"],
  nationalChampions: national,
  gpeRanking: gpe,
});
assert.ok(oneOverlap.filter((rider) => rider.source === "gpe").every((rider) => rider.gpeRank !== null));
assert.ok(oneOverlap.some((rider) => rider.gpeRank === 6));

const firstSeason = qualifyGpRiders({
  previousTop3: [],
  nationalChampions: national,
  gpeRanking: gpe,
});
assert.equal(firstSeason.filter((rider) => rider.source === "national-champion").length, 8);
assert.ok(firstSeason.filter((rider) => rider.source === "gpe").every((rider) => (rider.gpeRank ?? 17) <= 8));

const riderIds = ids("rider", 16);
const rounds = Array.from({ length: 8 }, (_, round) =>
  riderIds.map((riderId, i) => ({
    riderId,
    place: round % 2 === 0 ? i + 1 : 16 - i,
  })),
);
const table = gpSeasonTable(riderIds, rounds);
assert.equal(table.length, 16);
assert.ok(table.every((row) => row.points > 0));

console.log("Grand Prix qualification and season table checks passed");
