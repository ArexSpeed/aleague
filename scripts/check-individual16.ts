import assert from "node:assert/strict";
import {
  heatShort,
  heatTitle,
  ordinal,
  sourceLabel,
} from "../sports/speedway/sim/individual/labels";

import { INDIVIDUAL_DEFINITION as def } from "../sports/speedway/data/season";
import {
  formatHeat,
  GATE_LABELS,
  INDIVIDUAL_16,
  regularHeats,
  type HeatSource,
} from "../sports/speedway/sim/individual/format";
import { newStoredTournament } from "../sports/speedway/sim/individual/start";
import { storedTournamentSchema } from "../sports/speedway/types/individual";

const N = INDIVIDUAL_16.riders;
const sourceKey = (source: HeatSource) =>
  source.kind === "start-number"
    ? `n${source.number}`
    : source.kind === "regular-rank"
      ? `r${source.rank}`
      : `s${source.place}`;

// Heats are numbered 1..heatsTotal, in order, regular first, then the semi-final and the final.
assert.equal(INDIVIDUAL_16.heatsTotal, INDIVIDUAL_16.heats.length);
INDIVIDUAL_16.heats.forEach((heat, i) => assert.equal(heat.number, i + 1));
const regular = regularHeats();
assert.deepEqual(
  INDIVIDUAL_16.heats.map((heat) => heat.stage),
  [...regular.map(() => "regular"), "semifinal", "final"],
);
assert.equal(formatHeat(regular.length + 1)?.stage, "semifinal");
assert.equal(formatHeat(regular.length + 2)?.stage, "final");
assert.equal(formatHeat(INDIVIDUAL_16.heatsTotal + 1), undefined);

// Every heat has 4 different riders. Regular heats: start numbers only.
for (const heat of INDIVIDUAL_16.heats) {
  assert.equal(heat.gates.length, GATE_LABELS.length);
  assert.equal(
    new Set(heat.gates.map(sourceKey)).size,
    4,
    `heat ${heat.number}: 4 different riders`,
  );
}
const numbersOf = (heat: (typeof regular)[number]) =>
  heat.gates.map((source) => {
    assert.equal(source.kind, "start-number", `heat ${heat.number}: only start numbers`);
    return source.kind === "start-number" ? source.number : 0;
  });

// Starts: every start number 1..N the same number of times, nothing outside the range.
const starts = new Map<number, number>();
const meetings = new Map<string, number>();
const gatesOf = new Map<number, number[]>();
for (const heat of regular) {
  const numbers = numbersOf(heat);
  numbers.forEach((n, gate) => {
    assert.ok(
      Number.isInteger(n) && n >= 1 && n <= N,
      `heat ${heat.number}: number ${n} out of range`,
    );
    starts.set(n, (starts.get(n) ?? 0) + 1);
    const row = gatesOf.get(n) ?? [0, 0, 0, 0];
    row[gate]!++;
    gatesOf.set(n, row);
  });
  for (const a of numbers)
    for (const b of numbers)
      if (a < b) meetings.set(`${a}-${b}`, (meetings.get(`${a}-${b}`) ?? 0) + 1);
}
const totalStarts = regular.length * GATE_LABELS.length;
assert.equal(starts.size, N, "every start number rides");
const perRider = totalStarts / N;
assert.ok(Number.isInteger(perRider));
for (const [n, count] of starts) assert.equal(count, perRider, `number ${n}: ${count} starts`);
console.log(`regular round: ${regular.length} heats, ${totalStarts} starts, ${perRider} per rider`);

// Every pair meets exactly once. Exceptions are listed, not hidden.
const pairs = (N * (N - 1)) / 2;
const exceptions: string[] = [];
for (let a = 1; a <= N; a++)
  for (let b = a + 1; b <= N; b++) {
    const count = meetings.get(`${a}-${b}`) ?? 0;
    if (count !== 1) exceptions.push(`${a}-${b} x${count}`);
  }
assert.equal(pairs, regular.length * 6, "20 heats x 6 pairs = every pair once");
assert.deepEqual(exceptions, [], `pairs not meeting exactly once: ${exceptions.join(", ")}`);

// Gate spread is only reported (5 starts on 4 gates cannot be even).
for (const [n, row] of [...gatesOf].sort((x, y) => x[0] - y[0])) {
  console.log(`  no. ${n}: ${GATE_LABELS.map((label, i) => `${label}${row[i]}`).join(" ")}`);
}

// Semi-final: places 3-6 in gate order. Final: places 1-2, then the semi-final's first two.
const semifinal = INDIVIDUAL_16.heats.find((heat) => heat.stage === "semifinal")!;
const final = INDIVIDUAL_16.heats.find((heat) => heat.stage === "final")!;
assert.deepEqual(
  semifinal.gates,
  [3, 4, 5, 6].map((rank) => ({ kind: "regular-rank", rank })),
);
assert.deepEqual(final.gates, [
  { kind: "regular-rank", rank: 1 },
  { kind: "regular-rank", rank: 2 },
  { kind: "semifinal-place", place: 1 },
  { kind: "semifinal-place", place: 2 },
]);

// The format agrees with the cycle definition (individual.json).
assert.equal(def.format, INDIVIDUAL_16.id);
assert.equal(def.ridersPerTournament, N);
assert.deepEqual([...def.scoring.heatPoints], [...INDIVIDUAL_16.heatPoints]);
assert.deepEqual(def.scoring.counts, INDIVIDUAL_16.countInTournament);
assert.equal(def.stages.direct, final.gates.filter((s) => s.kind === "regular-rank").length);
assert.equal(def.stages.semifinal, semifinal.gates.length);
assert.equal(
  def.stages.semifinalAdvance,
  final.gates.filter((s) => s.kind === "semifinal-place").length,
);

// The semi-final does not count towards the tournament points, the regular round and the final do.
assert.equal(INDIVIDUAL_16.countInTournament.regular, true);
assert.equal(INDIVIDUAL_16.countInTournament.semifinal, false);
assert.equal(INDIVIDUAL_16.countInTournament.final, true);

// Helmet follows the gate.
assert.deepEqual([...INDIVIDUAL_16.helmetByGate], ["red", "blue", "white", "yellow"]);

// A new tournament: start numbers are a permutation of the riders, repeatable, saved with the seed.
const ids = Array.from({ length: N }, (_, i) => `r${String(i + 1).padStart(2, "0")}`);
const input = {
  def,
  country: "ARK",
  division: "open" as const,
  tournament: 1,
  riderIds: ids,
  attempt: 0,
  luck: 1,
};
const created = newStoredTournament(input);
storedTournamentSchema.parse(created);
assert.deepEqual([...created.startOrder].sort(), ids);
assert.equal(created.startOrder.length, N);
assert.deepEqual(created.heats, []);
assert.equal(created.seed, `${def.seed}-ark-open-t1`);
assert.deepEqual(newStoredTournament({ ...input, riderIds: [...ids].reverse() }), created);
assert.notEqual(newStoredTournament({ ...input, attempt: 1 }).seed, created.seed);
assert.notEqual(newStoredTournament({ ...input, tournament: 2 }).seed, created.seed);
assert.throws(() => newStoredTournament({ ...input, riderIds: ids.slice(1) }), /Expected/);
assert.throws(
  () => newStoredTournament({ ...input, riderIds: [...ids.slice(1), ids[1]!] }),
  /Duplicate/,
);

// A stored heat keeps the gate, helmet and points; one without them is rejected.
const played = {
  ...created,
  heats: [
    {
      number: 1,
      stage: "regular",
      source: "sim",
      riders: ids.slice(0, 4).map((riderId, i) => ({
        riderId,
        position: i + 1,
        gate: i + 1,
        helmet: INDIVIDUAL_16.helmetByGate[i],
        time: i === 0 ? 61.2 : null,
        points: INDIVIDUAL_16.heatPoints[i],
      })),
    },
  ],
};
storedTournamentSchema.parse(played);
assert.throws(() =>
  storedTournamentSchema.parse({
    ...played,
    heats: [
      {
        ...played.heats[0],
        riders: ids.slice(0, 4).map((riderId, i) => ({ riderId, position: i + 1 })),
      },
    ],
  }),
);

// Labels shown on the heat cards and in the picker.
assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal), [
  "1st",
  "2nd",
  "3rd",
  "4th",
  "11th",
  "12th",
  "13th",
  "21st",
  "22nd",
  "23rd",
]);
assert.equal(heatTitle(1), "Heat 1");
assert.equal(heatTitle(regular.length), `Heat ${regular.length}`);
assert.equal(heatTitle(semifinal.number), "Semi-final");
assert.equal(heatTitle(final.number), "Final");
assert.deepEqual([1, semifinal.number, final.number].map((number) => heatShort(number)), ["1", "SF", "F"]);
assert.equal(sourceLabel({ kind: "regular-rank", rank: 3 }), `3rd after heat ${regular.length}`);
assert.equal(sourceLabel({ kind: "semifinal-place", place: 1 }), "Winner of Semi-final");
assert.equal(sourceLabel({ kind: "semifinal-place", place: 2 }), "2nd of Semi-final");
assert.equal(sourceLabel({ kind: "start-number", number: 7 }), "No. 7");

console.log("individual-16 ok");
