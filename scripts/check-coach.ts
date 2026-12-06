/**
 * The coach of the simulator (engine/v1/coach.ts) on the real riders and clubs.
 *
 *   pnpm dlx tsx scripts/check-coach.ts [--matches=300] [--check]
 *
 * Prints how often the coaches change riders and what a coach is worth against a team without one.
 * With --check it also fails (exit code 1) when a rule is broken or the numbers leave the target.
 */
import { CLUBS } from "../sports/speedway/data/season";
import {
  applyCoachMoves,
  createRng,
  finishMatch,
  finishMatchWithCoach,
  matchScore,
  pickSquad,
  planCoachMoves,
  rollDayForm,
  rollWeather,
  surfaceOf,
  type CoachMove,
  type EngineRider,
  type MatchSetup,
  type PlayedHeat,
  type Side,
} from "../sports/speedway/engine/v1";
import { clubRiders, toEngineRider } from "../sports/speedway/sim/match-setup";

type Check = { name: string; ok: boolean; detail: string };

const argument = (name: string, fallback: number) => {
  const found = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  const value = found ? Number(found.split("=")[1]) : fallback;
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const matches = argument("matches", 300);
const shouldCheck = process.argv.includes("--check");
const clubsWithSquad = CLUBS.filter((club) => clubRiders(club.id).length >= 8);

function squadOf(clubId: string, seed: string): EngineRider[] {
  const pool = clubRiders(clubId).map((rider) => ({ ...toEngineRider(rider), age: rider.age }));
  return pickSquad(pool).map((rider) => ({ ...rider, dayForm: rollDayForm(seed, rider.id) }));
}

function setupOf(index: number): MatchSetup {
  const pick = createRng(`coach:pair:${index}`);
  const homeClub = clubsWithSquad[Math.floor(pick() * clubsWithSquad.length)]!;
  const awayChoices = clubsWithSquad.filter((club) => club.id !== homeClub.id);
  const awayClub = awayChoices[Math.floor(pick() * awayChoices.length)]!;
  const seed = `coach:${index}`;
  return {
    seed,
    conditions: {
      trackLength: homeClub.stadium.trackLength,
      surface: surfaceOf(homeClub.stadium.surface),
      weather: rollWeather(createRng(`${seed}:weather`)),
    },
    home: squadOf(homeClub.id, seed),
    away: squadOf(awayClub.id, seed),
  };
}

/** The same match with another hidden form of the day for every rider. */
function withOtherDayForm(setup: MatchSetup): MatchSetup {
  const other = (rider: EngineRider): EngineRider => ({
    ...rider,
    dayForm: rollDayForm(`${setup.seed}:other`, rider.id),
  });
  return { ...setup, home: setup.home.map(other), away: setup.away.map(other) };
}

const SIDES: Side[] = ["home", "away"];
const key = (moves: CoachMove[]) =>
  moves.map((m) => `${m.heat}:${m.side}:${m.gate}:${m.riderId}:${m.kind}`).join();

/** Everything the rules say about a match played by the coaches. Returns the broken rules. */
function breaches(heats: PlayedHeat[]): string[] {
  const problems: string[] = [];
  const tactical = new Map<string, number>();
  const rides = new Map<string, number>();
  const score = { home: 0, away: 0 };

  for (const heat of heats) {
    for (const side of SIDES) {
      const trails = score[side === "home" ? "away" : "home"] - score[side];
      const tactics = heat.riders.filter((r) => r.side === side && r.substitution === "tactic");
      if (tactics.length > 0 && trails < 6)
        problems.push(`heat ${heat.number}: tactic at ${trails}`);
    }
    for (const r of heat.riders) {
      rides.set(r.riderId, (rides.get(r.riderId) ?? 0) + 1);
      if (r.substitution === "tactic") tactical.set(r.riderId, (tactical.get(r.riderId) ?? 0) + 1);
    }
    score.home += heat.homePoints;
    score.away += heat.awayPoints;
  }
  for (const [id, n] of tactical) if (n > 1) problems.push(`${id} was tactical ${n} times`);
  for (const [id, n] of rides) {
    const limit = tactical.has(id) ? 6 : 5;
    if (n > limit) problems.push(`${id} rode ${n} heats`);
  }
  return problems;
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / (values.length || 1);

const legality: string[] = [];
const changes = { normal: [] as number[], tactic: [] as number[] };
const gains: number[] = [];
let better = 0;
let worse = 0;
let slowest = 0;
const durations: number[] = [];
let replayed = true;
let fair = true;

for (let index = 0; index < matches; index++) {
  const setup = setupOf(index);

  const started = performance.now();
  const coached = finishMatchWithCoach(setup);
  const took = performance.now() - started;
  slowest = Math.max(slowest, took);
  durations.push(took);

  legality.push(...breaches(coached.heats).map((p) => `match ${index}: ${p}`));
  if (key(finishMatchWithCoach(setup).moves) !== key(coached.moves)) replayed = false;

  for (const side of SIDES) {
    const own = coached.moves.filter((m: CoachMove) => m.side === side);
    changes.normal.push(own.filter((m: CoachMove) => m.kind === "normal").length);
    changes.tactic.push(own.filter((m: CoachMove) => m.kind === "tactic").length);
  }

  // Fair: another hidden form of the day, the same history, the same decisions.
  if (index < 60) {
    const other = withOtherDayForm(setup);
    let a = setup;
    let b = other;
    const played: PlayedHeat[] = [];
    for (let heat = 1; heat <= coached.heats.length; heat++) {
      const planned = planCoachMoves(a, played);
      if (key(planned) !== key(planCoachMoves(b, played))) fair = false;
      a = applyCoachMoves(a, planned);
      b = applyCoachMoves(b, planned);
      played.push(coached.heats[heat - 1]!);
    }
  }

  // A team with a coach against the same team without one (the same match, the same random numbers).
  const plain = matchScore(finishMatch(setup));
  for (const side of SIDES) {
    const rival: Side = side === "home" ? "away" : "home";
    const { heats } = finishMatchWithCoach(setup, [], undefined, [side]);
    const score = matchScore(heats);
    const gain = score[side] - score[rival] - (plain[side] - plain[rival]);
    gains.push(gain);
    if (gain > 0) better += 1;
    if (gain < 0) worse += 1;
  }
}

const normalPerTeam = mean(changes.normal);
const tacticPerTeam = mean(changes.tactic);
const meanGain = mean(gains);

console.log(`matches=${matches}`);
console.table({
  "normal changes per team": Number(normalPerTeam.toFixed(2)),
  "tactical changes per team": Number(tacticPerTeam.toFixed(2)),
  "points gained by a coach per match": Number(meanGain.toFixed(2)),
  "matches helped / hurt by a coach": `${better} / ${worse}`,
  "match, average / slowest (ms)": `${Math.round(mean(durations))} / ${Math.round(slowest)}`,
});

if (shouldCheck) {
  const checks: Check[] = [
    {
      name: "every rule kept",
      ok: legality.length === 0,
      detail: legality.slice(0, 3).join("; ") || "0 breaches",
    },
    { name: "same match = same moves", ok: replayed, detail: `${matches} matches played twice` },
    {
      name: "the hidden day form is not read",
      ok: fair,
      detail: "60 matches with another day form",
    },
    { name: "a coach adds points", ok: meanGain > 0, detail: meanGain.toFixed(2) },
    { name: "helped more often than hurt", ok: better > worse, detail: `${better} / ${worse}` },
    {
      name: "0.5-3 changes per team",
      ok: normalPerTeam + tacticPerTeam >= 0.5 && normalPerTeam + tacticPerTeam <= 3,
      detail: (normalPerTeam + tacticPerTeam).toFixed(2),
    },
    {
      name: "average match under 100 ms",
      ok: mean(durations) < 100,
      detail: `${Math.round(mean(durations))} ms`,
    },
  ];
  for (const check of checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}  ${check.name}  (${check.detail})`);
  }
  if (checks.some((check) => !check.ok)) process.exitCode = 1;
}
