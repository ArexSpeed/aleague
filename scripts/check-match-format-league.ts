import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { CLUBS } from "../sports/speedway/data/season";
import {
  createRng,
  DEFAULT_LUCK,
  finishMatch,
  heatStarts,
  pickSquad,
  rollWeather,
  setNextHeat,
  type EngineRider,
  type MatchSetup,
  type PlayedHeat,
} from "../sports/speedway/engine/v1";
import { clubRiders, toEngineRider } from "../sports/speedway/sim/match-setup";

/**
 * Regression test of the club league format: fixed seeds and squads, hash of everything the engine returns.
 * Generate the hashes on the code BEFORE the refactor: `pnpm dlx tsx scripts/check-match-format-league.ts --print`,
 * paste them into EXPECTED. The script must be green before and after every delivery of the format task.
 * Pure: no api/*, no stored matches.
 */

const SEEDS = Array.from({ length: 20 }, (_, i) => `reg-${i + 1}`);
const HEATS = 15;

/** key `<set>:<seed>` -> first 16 hex chars of sha256. Filled from `--print`. */
const EXPECTED: Record<string, string> = {};

type Rider = EngineRider & { age: number };

const squadOf = (clubId: string): Rider[] =>
  pickSquad(clubRiders(clubId).map((r) => ({ ...toEngineRider(r), age: r.age })));

/** First rider of the club who is not in the squad: used as a substitute. */
const spareOf = (clubId: string, squad: Rider[]): EngineRider => {
  const taken = new Set(squad.map((r) => r.id));
  const spare = clubRiders(clubId).find((r) => !taken.has(r.id));
  assert.ok(spare, `${clubId}: no rider outside the squad for the substitution case`);
  return toEngineRider(spare);
};

function buildSets(): Record<string, Omit<MatchSetup, "seed" | "conditions">> {
  const [c1, c2, c3, c4] = CLUBS.slice(0, 4).map((club) => club.id) as [
    string,
    string,
    string,
    string,
  ];
  const home2 = squadOf(c3);
  const away2 = squadOf(c4);
  return {
    A: { luck: DEFAULT_LUCK, home: squadOf(c1), away: squadOf(c2) },
    B: {
      luck: DEFAULT_LUCK,
      home: home2,
      away: away2,
      substitutions: {
        3: { 1: { rider: spareOf(c3, home2), kind: "normal" } },
        8: { 3: { rider: spareOf(c4, away2), kind: "tactic" } },
      },
    },
  };
}

const shuffled = (rng: () => number) => {
  const p = [1, 2, 3, 4];
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return p;
};

function hashOf(base: Omit<MatchSetup, "seed" | "conditions">, seed: string): string {
  const setup: MatchSetup = {
    ...base,
    seed,
    conditions: {
      trackLength: 340,
      surface: "medium",
      weather: rollWeather(createRng(`${seed}:weather`)),
    },
  };

  const heats = finishMatch(setup);
  assert.equal(heats.length, HEATS, `${seed}: finishMatch should play ${HEATS} heats`);

  const starts = Array.from({ length: HEATS }, (_, i) =>
    heatStarts(setup, heats, i + 1).map((s) => [s.side, s.slot, s.substitute?.rider.id ?? null]),
  );

  const rng = createRng(`${seed}:manual`);
  const manual: PlayedHeat[] = [];
  for (let i = 0; i < HEATS; i++) manual.push(setNextHeat(setup, manual, shuffled(rng)));

  return createHash("sha256")
    .update(JSON.stringify({ heats, starts, manual }))
    .digest("hex")
    .slice(0, 16);
}

const sets = buildSets();
const actual: Record<string, string> = {};
for (const [name, base] of Object.entries(sets)) {
  for (const seed of SEEDS) actual[`${name}:${seed}`] = hashOf(base, seed);
}

if (process.argv.includes("--print")) {
  console.log("const EXPECTED: Record<string, string> = {");
  for (const [key, hash] of Object.entries(actual)) console.log(`  "${key}": "${hash}",`);
  console.log("};");
  process.exit(0);
}

assert.ok(
  Object.keys(EXPECTED).length > 0,
  "EXPECTED is empty: run with --print on the code before the refactor and paste the result",
);
assert.deepEqual(
  Object.keys(EXPECTED).sort(),
  Object.keys(actual).sort(),
  "EXPECTED keys differ from the run",
);

const diff = Object.keys(actual).filter((key) => actual[key] !== EXPECTED[key]);
assert.equal(diff.length, 0, `league format changed for: ${diff.join(", ")}`);

console.log(`check-match-format-league: OK (${Object.keys(actual).length} matches)`);
