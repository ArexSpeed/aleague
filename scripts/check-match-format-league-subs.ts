import assert from "node:assert/strict";

import {
  CLASSIC_15,
  heatStarts,
  setNextHeat,
  validateSubstitution,
  type EngineRider,
  type MatchSetup,
  type PlayedHeat,
  type Side,
  type Substitution,
  type SubstitutionCheck,
} from "../sports/speedway/engine/v1";

/**
 * Substitution rules of the club league (docs/match-format/classic-15.md, "Zmiany zawodników").
 * Pure: made-up riders, no api/*, no stored matches. Slot n of a side is the rider "h<n>" or "a<n>".
 * The better the rider the lower the slot, so before any heat is ridden the nominated heats
 * never pick the juniors 6-8.
 */

const rider = (id: string, strength: number): EngineRider => ({
  id,
  strength,
  technique: strength,
  fighting: strength,
  reflex: strength,
  condition: strength,
  form: 100,
});

const squad = (prefix: string) =>
  Array.from({ length: 8 }, (_, i) => rider(`${prefix}${i + 1}`, 90 - i * 5));
const home = squad("h");
const away = squad("a");
const H = (slot: number) => home[slot - 1]!;
const A = (slot: number) => away[slot - 1]!;

type Subs = NonNullable<MatchSetup["substitutions"]>;

const setupOf = (substitutions: Subs = {}): MatchSetup => ({
  seed: "league-subs",
  conditions: { trackLength: 340, surface: "medium", weather: "sun" },
  home,
  away,
  substitutions,
});

const sub = (kind: Substitution["kind"], r: EngineRider): Substitution => ({ kind, rider: r });

const check = (
  setup: MatchSetup,
  played: PlayedHeat[],
  heat: number,
  gate: number,
  r: EngineRider,
  kind: Substitution["kind"],
): SubstitutionCheck => validateSubstitution(CLASSIC_15, setup, played, heat, gate, sub(kind, r));

const accept = (result: SubstitutionCheck, label: string) =>
  assert.deepEqual(result, { ok: true }, label);
const reject = (result: SubstitutionCheck, error: string, label: string) =>
  assert.deepEqual(result, { ok: false, error }, label);

const NORMAL = "Only slots 6, 7, 8 can be a normal substitute";
const DEFICIT = "Tactical substitution needs a 6-point deficit";

// ---------- Rules as data ----------

assert.deepEqual(
  CLASSIC_15.substitutions,
  {
    reserveSlot: 8,
    reserveMaxHeats: 5,
    juniorSlots: [6, 7, 8],
    tactical: { trailingBy: 6, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
  "classic-15 substitution rules",
);
assert.deepEqual([...CLASSIC_15.normalSubstituteSlots], [6, 7, 8], "normal substitute slots");
assert.deepEqual([...CLASSIC_15.tacticalSlots], [1, 2, 3, 4, 5, 6, 7, 8], "tactical slots");

// ---------- Playing heats by hand ----------

type Margin = "5:1" | "4:2" | "3:3";
const POSITIONS: Record<Margin, { win: [number, number]; lose: [number, number] }> = {
  "5:1": { win: [1, 2], lose: [3, 4] },
  "4:2": { win: [1, 3], lose: [2, 4] },
  "3:3": { win: [1, 4], lose: [2, 3] },
};

/** Rides the next heat: `winner` takes it with the given margin (riders of a side in gate order). */
function nextHeat(setup: MatchSetup, played: PlayedHeat[], winner: Side, margin: Margin) {
  const { win, lose } = POSITIONS[margin];
  const taken = { win: 0, lose: 0 };
  const starts = heatStarts(setup, played, played.length + 1);
  return setNextHeat(
    setup,
    played,
    starts.map((s) => (s.side === winner ? win[taken.win++]! : lose[taken.lose++]!)),
  );
}

function ride(setup: MatchSetup, results: [Side, Margin][]): PlayedHeat[] {
  const played: PlayedHeat[] = [];
  for (const [winner, margin] of results) played.push(nextHeat(setup, played, winner, margin));
  return played;
}

/** 9:3 after two heats: the other side trails by exactly 6 points. */
const leads = (side: Side): [Side, Margin][] => [
  [side, "5:1"],
  [side, "4:2"],
];

// ---------- Normal substitution: the juniors 6, 7, 8 ----------

{
  const setup = setupOf();
  // Heat 1: H1, H2 on gates 1, 2 (tracks A, B), A1, A2 on gates 3, 4 (C, D).
  for (const slot of [6, 7, 8]) {
    accept(check(setup, [], 1, 1, H(slot), "normal"), `H${slot} comes in for H1`);
    accept(check(setup, [], 1, 3, A(slot), "normal"), `A${slot} comes in for A1`);
  }
  accept(check(setup, [], 15, 2, H(8), "normal"), "the reserve rides a nominated heat");

  reject(check(setup, [], 1, 1, H(3), "normal"), NORMAL, "a senior is not a normal substitute");
  reject(check(setup, [], 1, 1, H(5), "normal"), NORMAL, "slot 5 is not a normal substitute");
  reject(check(setup, [], 1, 1, A(6), "normal"), NORMAL, "a junior of the other side");
  reject(check(setup, [], 1, 1, H(1), "normal"), "A rider cannot replace himself", "himself");
  // Heat 4 has H7 on gate 2, so H7 already rides it.
  reject(
    check(setup, [], 4, 1, H(7), "normal"),
    "Rider already rides in this heat",
    "H7 already rides heat 4",
  );
}

// ---------- Tactical substitution: the deficit ----------

{
  const setup = setupOf();
  reject(check(setup, [], 1, 1, H(3), "tactic"), DEFICIT, "no deficit at 0:0");
  reject(check(setup, [], 1, 1, H(8), "tactic"), DEFICIT, "slot 8 is checked for the deficit too");

  const one = ride(setup, [["away", "5:1"]]);
  reject(check(setup, one, 2, 1, H(8), "tactic"), DEFICIT, "4 points is not enough");

  const two = ride(setup, leads("away"));
  accept(check(setup, two, 3, 1, H(1), "tactic"), "exactly 6 points is enough");
  accept(check(setup, two, 3, 1, H(7), "tactic"), "a junior can be tactical too");
  accept(check(setup, two, 3, 1, H(8), "tactic"), "the junior 8 can be tactical too");
  reject(
    check(setup, two, 4, 1, H(1), "tactic"),
    "Tactical substitution can be set only for the next heat",
    "only the next heat",
  );

  // The same for the away side, and the leader gets nothing.
  const awayTrails = ride(setup, leads("home"));
  accept(check(setup, awayTrails, 3, 3, A(1), "tactic"), "away trails by 6");
  reject(check(setup, awayTrails, 3, 1, H(1), "tactic"), DEFICIT, "the leader cannot");
}

// ---------- Tactical substitution: a junior for a junior, two at once ----------

{
  const setup = setupOf();
  const three = ride(setup, [...leads("away"), ["away", "5:1"]]);
  // Heat 4: home gate 2 is the junior H7.
  accept(check(setup, three, 4, 2, H(8), "tactic"), "a junior comes in for a junior");
  reject(
    check(setup, three, 4, 2, H(1), "tactic"),
    "A junior can be replaced only by another junior",
    "a senior cannot replace a junior",
  );
  reject(
    check(setup, three, 4, 2, H(6), "normal"),
    "A junior can be replaced as a normal change only by the reserve",
    "junior 6 is no normal change for junior 7",
  );

  // The double tactic: both home gates of heat 3 in one go.
  const two = ride(setup, leads("away"));
  const first = setupOf({ 3: { 1: sub("tactic", H(8)) } });
  accept(check(first, two, 3, 2, H(7), "tactic"), "the second tactical rider of the heat");
  reject(
    check(first, two, 3, 2, H(8), "tactic"),
    "Rider already rides in this heat",
    "the same rider cannot take both gates",
  );
}

// ---------- Tactical substitution: once per rider ----------

{
  // Heat 3: H1 is tactical for H3. Then away wins heat 3 as well (deficit 12).
  const withTactic = setupOf({ 3: { 1: sub("tactic", H(1)) } });
  const played = ride(withTactic, [...leads("away"), ["away", "5:1"]]);
  assert.equal(played[2]!.riders.find((r) => r.riderId === "h1")?.substitution, "tactic");

  reject(
    check(withTactic, played, 4, 1, H(1), "tactic"),
    "Rider was already tactical once",
    "H1 cannot be tactical twice",
  );
  accept(check(withTactic, played, 4, 1, H(2), "tactic"), "another rider can");
}

// ---------- Limits of heats ----------

{
  // The reserve H8 rides no regular heat: at most 5 heats.
  const subs: Subs = {};
  for (const heat of [1, 2, 3, 4, 5]) {
    accept(check(setupOf(subs), [], heat, 1, H(8), "normal"), `reserve in heat ${heat}`);
    subs[heat] = { 1: sub("normal", H(8)) };
  }
  reject(
    check(setupOf(subs), [], 6, 1, H(8), "normal"),
    "Reserve can ride at most 5 heats",
    "the reserve's 6th heat",
  );
}

{
  // The junior H6 rides heats 2, 6 and 12: two more heats make 5, a third is too many.
  const subs: Subs = {};
  for (const heat of [1, 3]) {
    accept(check(setupOf(subs), [], heat, 1, H(6), "normal"), `H6 in heat ${heat}`);
    subs[heat] = { 1: sub("normal", H(6)) };
  }
  reject(
    check(setupOf(subs), [], 4, 1, H(6), "normal"),
    "Rider can ride at most 5 heats",
    "H6 in a 6th heat",
  );
}

console.log("check-match-format-league-subs: ok");
