import assert from "node:assert/strict";

import { INDIVIDUAL_DEFINITION as def } from "../sports/speedway/data/season";
import type { EngineRider } from "../sports/speedway/engine/v1";
import { INDIVIDUAL_16 } from "../sports/speedway/sim/individual/format";
import {
  finishIndividualTournament,
  heatLineup,
  isRegularDone,
  nextHeatNumber,
  playNextIndividualHeat,
  setNextIndividualHeat,
  tournamentProgress,
} from "../sports/speedway/sim/individual/play";
import { newStoredTournament } from "../sports/speedway/sim/individual/start";
import { finalists, tournamentPoints } from "../sports/speedway/sim/individual/tournament";
import { isCycleLocked } from "../sports/speedway/sim/individual/cycle-record";
import { storedTournamentSchema, type StoredTournament } from "../sports/speedway/types/individual";
import { tournamentResult, withResult } from "../sports/speedway/sim/individual/result";

const N = INDIVIDUAL_16.riders;
const ids = Array.from({ length: N }, (_, i) => `r${String(i + 1).padStart(2, "0")}`);
// Stronger riders first, so the ranking has a clear order.
const engineRiders = new Map<string, EngineRider>(
  ids.map((id, i) => [
    id,
    {
      id,
      strength: 90 - i * 3,
      technique: 90 - i * 3,
      fighting: 90 - i * 3,
      reflex: 90 - i * 3,
      condition: 90 - i * 3,
      form: 100,
    },
  ]),
);
const riderOf = (id: string) => engineRiders.get(id)!;

const create = (attempt = 0): StoredTournament =>
  newStoredTournament({
    def,
    country: "ARK",
    division: "open",
    tournament: 1,
    riderIds: ids,
    attempt,
    luck: 1,
  });

// Lineup of heat 1 = start numbers 1-4 on gates A-D.
const stored = create();
assert.deepEqual(
  heatLineup(stored, def, 1).map((entry) => entry.riderId),
  stored.startOrder.slice(0, 4),
);
assert.equal(nextHeatNumber(stored), 1);

// The regular round: 20 heats, in order, 4 different riders, 6 points a heat, helmets follow gates.
const regularCount = INDIVIDUAL_16.heats.filter((heat) => heat.stage === "regular").length;
for (let i = 0; i < regularCount; i++) {
  assert.equal(nextHeatNumber(stored), i + 1, "heats go in order");
  const heat = playNextIndividualHeat(stored, def, riderOf);
  assert.equal(heat.number, i + 1);
  assert.equal(heat.stage, "regular");
  assert.equal(new Set(heat.riders.map((r) => r.riderId)).size, 4);
  assert.deepEqual(heat.riders.map((r) => r.position).sort(), [1, 2, 3, 4]);
  assert.equal(
    heat.riders.reduce((sum, r) => sum + r.points, 0),
    6,
  );
  heat.riders.forEach((r, gate) => {
    assert.equal(r.gate, gate + 1);
    assert.equal(r.helmet, INDIVIDUAL_16.helmetByGate[gate]);
    assert.ok(r.time !== null && r.time > 0);
  });
  stored.heats.push(heat);
  // The semi-final never starts before heat 20 is done.
  if (i < regularCount - 1) assert.equal(isRegularDone(stored), false);
}
assert.equal(isRegularDone(stored), true);
assert.equal(nextHeatNumber(stored), regularCount + 1);
storedTournamentSchema.parse(stored);
assert.equal(isCycleLocked([stored]), true);

// Same seed = same heats, also after taking a heat back; a reset (new attempt) gives another tournament.
const again = create();
for (const heat of stored.heats) {
  const replay = playNextIndividualHeat(again, def, riderOf);
  assert.deepEqual(replay, heat);
  again.heats.push(replay);
}
const other = create(1);
assert.notDeepEqual(other.startOrder, stored.startOrder);
assert.notDeepEqual(playNextIndividualHeat(other, def, riderOf).riders, stored.heats[0]!.riders);

// After the regular round: ranking, promotion, tournament points (every heat gives 6 points).
const progress = tournamentProgress(stored, def);
assert.equal(progress.regularDone, true);
assert.equal(progress.ranking.length, N);
assert.equal(
  progress.ranking.reduce((sum, row) => sum + row.points, 0),
  regularCount * 6,
);
assert.equal(progress.direct.length, def.stages.direct);
assert.equal(progress.semifinal.length, def.stages.semifinal);
assert.deepEqual(
  progress.direct,
  progress.ranking.slice(0, def.stages.direct).map((r) => r.riderId),
);

// Heat 21: places 3-6 on gates A-D. Heat 22 before it is ridden: places 1-2, the rest unknown.
const ranked = progress.ranking.map((row) => row.riderId);
assert.deepEqual(
  heatLineup(stored, def, 21).map((e) => e.riderId),
  ranked.slice(2, 6),
);
assert.deepEqual(
  heatLineup(stored, def, 22).map((e) => e.riderId),
  [ranked[0], ranked[1], null, null],
);

// Heats by hand: wrong positions are refused, right ones are stored without times.
assert.throws(() => setNextIndividualHeat(stored, def, [1, 1, 2, 3]), /each once/);
assert.throws(() => setNextIndividualHeat(stored, def, [1, 2, 3]), /each once/);
const byHand = setNextIndividualHeat(stored, def, [2, 1, 4, 3]);
assert.equal(byHand.source, "set");
assert.equal(byHand.number, regularCount + 1);
assert.ok(byHand.riders.every((r) => r.time === null));
assert.deepEqual(
  byHand.riders.map((r) => r.points),
  [2, 3, 0, 1],
);

// Semi-final by the engine, then the final gets the best two of it.
const semifinal = playNextIndividualHeat(stored, def, riderOf);
assert.equal(semifinal.stage, "semifinal");
stored.heats.push(semifinal);
const expectedFinal = finalists(progress.direct, semifinal, def.stages);
assert.deepEqual(
  heatLineup(stored, def, 22).map((e) => e.riderId),
  expectedFinal,
);
const final = playNextIndividualHeat(stored, def, riderOf);
assert.equal(final.stage, "final");
stored.heats.push(final);

// Finished: nothing more to ride.
assert.equal(nextHeatNumber(stored), null);
assert.equal(stored.heats.length, INDIVIDUAL_16.heatsTotal);
assert.throws(() => playNextIndividualHeat(stored, def, riderOf), /finished/);
storedTournamentSchema.parse(stored);

// Tournament points = regular + final, the semi-final is not counted.
const points = tournamentPoints(stored.heats, ids, def.scoring);
for (const row of points.values()) assert.equal(row.total, row.regular + row.final);
assert.equal(
  [...points.values()].reduce((sum, row) => sum + row.total, 0),
  (regularCount + 1) * 6,
);
assert.equal(
  [...points.values()].reduce((sum, row) => sum + row.semifinal, 0),
  6,
);

// "Simulate tournament" from a fresh start gives exactly the heats ridden one by one.
const all = finishIndividualTournament(create(), def, riderOf);
assert.deepEqual(all, stored.heats);

// Taking a heat back and riding it again gives the same heat (the seed is per heat).
const undone: StoredTournament = { ...stored, heats: stored.heats.slice(0, -1) };
assert.deepEqual(playNextIndividualHeat(undone, def, riderOf), stored.heats.at(-1));

// Classification: 1-4 from the final, 5-6 the semi-final's losers (by the regular ranking), 7-16 by the regular ranking.
const regularOrder = tournamentProgress(
  { ...stored, heats: stored.heats.slice(0, regularCount) },
  def,
).ranking.map((row) => row.riderId);
const rankIn = (id: string) => regularOrder.indexOf(id);
const result = tournamentResult(stored, def);
assert.equal(result.complete, true);
assert.equal(result.standings.length, N);
assert.deepEqual(
  result.standings.map((row) => row.place),
  Array.from({ length: N }, (_, i) => i + 1),
);
assert.equal(new Set(result.standings.map((row) => row.riderId)).size, N);

const byPosition = (heat: StoredTournament["heats"][number]) =>
  [...heat.riders].sort((a, b) => a.position - b.position).map((r) => r.riderId);
assert.deepEqual(
  result.standings.slice(0, 4).map((row) => row.riderId),
  byPosition(final),
);
const droppedOut = byPosition(semifinal).slice(def.stages.semifinalAdvance);
assert.deepEqual(
  result.standings.slice(4, 4 + droppedOut.length).map((row) => row.riderId),
  [...droppedOut].sort((a, b) => rankIn(a) - rankIn(b)), // by the regular ranking, not by the semi-final place
);
const topSix = new Set(result.standings.slice(0, 6).map((row) => row.riderId));
assert.deepEqual(
  result.standings.slice(6).map((row) => row.riderId),
  regularOrder.filter((id) => !topSix.has(id)),
);
assert.deepEqual(
  result.standings.slice(0, 4).map((row) => row.stage),
  ["final", "final", "final", "final"],
);
assert.deepEqual(
  result.standings.slice(4, 6).map((row) => row.stage),
  ["semifinal", "semifinal"],
);
assert.ok(result.standings.slice(6).every((row) => row.stage === "regular"));

// The points in the result are the tournament points: regular + final, nothing from the semi-final.
for (const row of result.standings) {
  assert.equal(row.total, points.get(row.riderId)!.total);
  assert.equal(row.total, row.regular + row.final);
}
assert.equal(
  result.standings.reduce((sum, row) => sum + row.semifinal, 0),
  6,
);
assert.equal(
  result.standings.reduce((sum, row) => sum + row.total, 0),
  (regularCount + 1) * 6,
);
assert.ok(result.standings.every((row) => stored.startOrder[row.startNumber - 1] === row.riderId));

// Drop-outs go by the regular ranking even when the semi-final order says otherwise.
const flipped: StoredTournament = {
  ...stored,
  heats: stored.heats.map((heat) =>
    heat.stage === "semifinal"
      ? {
          ...heat,
          riders: heat.riders.map((r) => ({
            ...r,
            position: r.position <= 2 ? r.position : 7 - r.position,
          })),
        }
      : heat,
  ),
};
const flippedDropped = tournamentResult(flipped, def)
  .standings.slice(4, 6)
  .map((row) => row.riderId);
assert.deepEqual(
  flippedDropped,
  [...flippedDropped].sort((a, b) => rankIn(a) - rankIn(b)),
);

// A projection before the tournament is over: after the regular round the direct qualifiers lead.
const afterRegular: StoredTournament = { ...stored, heats: stored.heats.slice(0, regularCount) };
const projection = tournamentResult(afterRegular, def);
assert.equal(projection.complete, false);
assert.deepEqual(
  projection.standings.slice(0, def.stages.direct).map((r) => r.riderId),
  progress.direct,
);
assert.deepEqual(
  projection.standings
    .slice(def.stages.direct, def.stages.direct + def.stages.semifinal)
    .map((r) => r.riderId),
  progress.semifinal,
);
assert.equal(tournamentResult(create(), def).complete, false);
assert.equal(tournamentResult(create(), def).standings.length, N); // the empty tournament is still a table

// withResult keeps the result in the record; the schema accepts it; the cycle reads totals from it.
const saved = withResult(stored, def);
assert.deepEqual(saved.result, result);
storedTournamentSchema.parse(saved);

console.log("individual-16 play ok");
