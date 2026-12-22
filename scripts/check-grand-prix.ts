import assert from "node:assert/strict";

import { GRAND_PRIX_DEFINITION as def, GRAND_PRIX_FIXTURES, RIDERS } from "../sports/speedway/data/season";
import {
  formatHeat,
  GRAND_PRIX_16,
  GRAND_PRIX_QUALIFIER_16,
  INDIVIDUAL_16,
} from "../sports/speedway/sim/individual/format";
import { heatShort, heatTitle, sourceLabel } from "../sports/speedway/sim/individual/labels";
import {
  finishIndividualTournament,
  heatLineup,
  nextHeatNumber,
  regularRanking,
} from "../sports/speedway/sim/individual/play";
import { assignStartNumbers } from "../sports/speedway/sim/individual/tournament";
import { gpeId, gpRoundId, parseGrandPrixId } from "../sports/speedway/sim/grand-prix/ids";
import { qualifyGrandPrixRiders } from "../sports/speedway/sim/grand-prix/qualify";
import { grandPrixResult } from "../sports/speedway/sim/grand-prix/result";
import { grandPrixTable } from "../sports/speedway/sim/grand-prix/table";
import { parseIndividualFixtureId } from "../sports/speedway/sim/individual/fixtures";
import { toEngineRider } from "../sports/speedway/sim/match-setup";
import type { StoredTournament } from "../sports/speedway/types/individual";

const ids = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const champions = ids("c", 8);
const gpe = ids("g", 16);
const take = (field: ReturnType<typeof qualifyGrandPrixRiders>) =>
  field.map((entrant) => entrant.riderId);

let field = qualifyGrandPrixRiders({
  previousTop: ["p1", "p2", "p3"],
  nationalChampions: champions,
  gpeRanking: gpe,
  size: 16,
});
assert.equal(field.length, 16);
assert.deepEqual(take(field).slice(11), gpe.slice(0, 5));

for (const overlap of [1, 2, 3]) {
  const previousTop = ["p1", "p2", "p3"].map((id, i) =>
    i < overlap ? champions[i]! : id,
  );
  field = qualifyGrandPrixRiders({
    previousTop,
    nationalChampions: champions,
    gpeRanking: gpe,
    size: 16,
  });
  assert.equal(new Set(take(field)).size, 16);
  assert.equal(field.filter((entrant) => entrant.source === "gpe").length, 5 + overlap);
}

field = qualifyGrandPrixRiders({
  previousTop: ["g2"],
  nationalChampions: champions,
  gpeRanking: gpe,
  size: 16,
});
assert.ok(!field.some((entrant) => entrant.source === "gpe" && entrant.riderId === "g2"));
assert.equal(field.find((entrant) => entrant.source === "gpe")!.riderId, "g1");

field = qualifyGrandPrixRiders({
  previousTop: [],
  nationalChampions: champions,
  gpeRanking: gpe,
  size: 16,
});
assert.deepEqual(take(field), [...champions, ...gpe.slice(0, 8)]);
// Junior GP: a rider of last season's top 3 who is too old now loses the place; the next of the GPE takes it.
field = qualifyGrandPrixRiders({
  previousTop: ["p1", "p2", "p3"],
  nationalChampions: champions,
  gpeRanking: gpe,
  size: 16,
  canRidePreviousTop: (id) => id !== "p1",
});
assert.equal(field.length, 16);
assert.ok(!take(field).includes("p1"));
assert.deepEqual(take(field).slice(0, 2), ["p2", "p3"]);
assert.deepEqual(take(field).slice(10), gpe.slice(0, 6));
// Everybody too old: the whole top 3 goes to the GPE (1-8), like in the first season.
field = qualifyGrandPrixRiders({
  previousTop: ["p1", "p2", "p3"],
  nationalChampions: champions,
  gpeRanking: gpe,
  size: 16,
  canRidePreviousTop: () => false,
});
assert.deepEqual(take(field), [...champions, ...gpe.slice(0, 8)]);

assert.throws(
  () =>
    qualifyGrandPrixRiders({
      previousTop: [],
      nationalChampions: champions,
      gpeRanking: gpe.slice(0, 5),
      size: 16,
    }),
  /Only 13/,
);

assert.equal(def.rounds, 8);
assert.equal(def.venues.every((venue) => venue.name === "TBD" && venue.city === null), true);
// Open: GPE + 8 rounds, junior: GPE + 4 rounds.
assert.equal(GRAND_PRIX_FIXTURES.length, 14);
assert.deepEqual(parseGrandPrixId(gpeId("junior")), {
  stage: "gpe",
  division: "junior",
  round: 1,
});
assert.deepEqual(parseGrandPrixId(gpRoundId("open", 8)), {
  stage: "gp",
  division: "open",
  round: 8,
});
assert.equal(parseIndividualFixtureId(gpeId("open")), null);
assert.equal(parseIndividualFixtureId(gpRoundId("open", 1)), null);

assert.equal(GRAND_PRIX_QUALIFIER_16.heatsTotal, 20);
assert.ok(GRAND_PRIX_QUALIFIER_16.heats.every((heat) => heat.stage === "regular"));
assert.equal(GRAND_PRIX_16.heatsTotal, 23);
assert.equal(INDIVIDUAL_16.heatsTotal, 22);
const ranks = (number: number) =>
  formatHeat(number, GRAND_PRIX_16)!.gates.map((gate) =>
    gate.kind === "regular-rank" ? gate.rank : -1,
  );
assert.deepEqual(ranks(21), [1, 4, 5, 8]);
assert.deepEqual(ranks(22), [2, 3, 6, 7]);
assert.equal(heatTitle(21, GRAND_PRIX_16), "Semi-final 1");
assert.equal(heatShort(22, GRAND_PRIX_16), "SF2");
assert.equal(sourceLabel(formatHeat(23, GRAND_PRIX_16)!.gates[1]!, GRAND_PRIX_16),
  "Winner of Semi-final 2");

const riderPool = RIDERS.filter((rider) => rider.nation === "ARK").slice(0, 16).map((rider) => rider.id);
assert.equal(riderPool.length, 16);
const riderOf = (id: string) => toEngineRider(RIDERS.find((rider) => rider.id === id)!);

function fresh(seed: string): StoredTournament {
  return {
    seed,
    engine: "test",
    luck: 1,
    weather: "sun",
    startOrder: assignStartNumbers(riderPool, seed),
    heats: [],
  };
}

const gpeStored = fresh("gpe-test");
gpeStored.heats = finishIndividualTournament(
  gpeStored,
  def,
  riderOf,
  GRAND_PRIX_QUALIFIER_16,
);
assert.equal(gpeStored.heats.length, 20);
assert.equal(nextHeatNumber(gpeStored, GRAND_PRIX_QUALIFIER_16), null);
const gpeResult = grandPrixResult(gpeStored, def, GRAND_PRIX_QUALIFIER_16);
assert.equal(gpeResult.complete, true);
assert.equal(gpeResult.standings.length, 16);
assert.ok(gpeResult.standings.every((row) => row.stage === "regular"));

for (let seed = 0; seed < 25; seed++) {
  const tournament = fresh(`gp-test-${seed}`);
  tournament.heats = finishIndividualTournament(
    tournament,
    def,
    riderOf,
    GRAND_PRIX_16,
  );
  assert.equal(tournament.heats.length, 23);
  const sf1 = tournament.heats[20]!;
  const sf2 = tournament.heats[21]!;
  const final = tournament.heats[22]!;
  const result = grandPrixResult(tournament, def, GRAND_PRIX_16);
  assert.equal(result.complete, true);
  assert.equal(new Set(result.standings.map((row) => row.riderId)).size, 16);

  const regularOnly = { ...tournament, heats: tournament.heats.slice(0, 20) };
  const lineup = (number: number) =>
    heatLineup(regularOnly, def, number, GRAND_PRIX_16).map((entry) => entry.riderId);
  const rankedIds = regularRanking(regularOnly, def).map((row) => row.riderId);
  assert.deepEqual(lineup(21), [1, 4, 5, 8].map((rank) => rankedIds[rank - 1]));
  assert.deepEqual(lineup(22), [2, 3, 6, 7].map((rank) => rankedIds[rank - 1]));
  assert.equal(sf1.riders.length, 4);
  assert.equal(sf2.riders.length, 4);

  const top2 = (heat: typeof sf1) =>
    [...heat.riders].sort((a, b) => a.position - b.position).slice(0, 2).map((rider) => rider.riderId);
  assert.deepEqual(
    new Set(final.riders.map((rider) => rider.riderId)),
    new Set([...top2(sf1), ...top2(sf2)]),
  );
}

const places = (order: string[]) => new Map(order.map((id, i) => [id, i + 1]));
const riders = ["a", "b", "c", "d"];
let table = grandPrixTable(riders, [places(["a", "b", "c", "d"]), null, null], def.roundPoints);
assert.deepEqual(table.map((row) => row.total), [20, 18, 16, 14]);

const all = ids("r", 16);
table = grandPrixTable(all, Array.from({ length: 8 }, () => places(all)), def.roundPoints);
assert.equal(table.length, 16);
assert.equal(table[0]!.total, 20 * 8);
assert.equal(table[15]!.total, 8);

table = grandPrixTable(
  ["x", "y"],
  [places(["x", "y"]), places(["y", "x"]), places(["y", "x"]), places(["x", "y"])],
  def.roundPoints,
);
assert.equal(table[0]!.total, table[1]!.total);
assert.equal(table[0]!.wins, 2);

table = grandPrixTable(
  ["x", "y"],
  [places(["x", "y"]), places(["y", "x"])],
  def.roundPoints,
);
assert.equal(table[0]!.riderId, "y");

console.log("grand prix: ok");
