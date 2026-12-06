/**
 * Balance of the heat engine on the real riders and clubs.
 *
 *   pnpm dlx tsx scripts/check-engine-balance.ts [--matches=1000] [--luck=1] [--check]
 *
 * Plays random club matches and prints the points per heat (AH, a bonus counts like in the Stats
 * tables) by rider rating. With --check it also fails (exit code 1) when the engine leaves the
 * target ranges.
 */
import { CLUBS } from "../sports/speedway/data/season";
import {
  createRng,
  DEFAULT_LUCK,
  pickSquad,
  rollDayForm,
  rollWeather,
  simulateMatch,
  surfaceOf,
  type EngineRider,
  type MatchSetup,
} from "../sports/speedway/engine/v1";
import { clubRiders, toEngineRider } from "../sports/speedway/sim/match-setup";

const MIN_HEATS = 40;
const TOP_BUCKET_FROM = 88;
const BUCKETS: readonly (readonly [number, number])[] = [
  [60, 65],
  [65, 70],
  [70, 75],
  [75, 80],
  [80, 85],
  [85, TOP_BUCKET_FROM],
  [TOP_BUCKET_FROM, 101],
];

type RiderTally = { rating: number; heats: number; points: number; wins: number };
type Bucket = { label: string; riders: number; avgHeat: number; winRate: number };
type Check = { name: string; ok: boolean; detail: string };

const argument = (name: string, fallback: number) => {
  const found = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  const value = found ? Number(found.split("=")[1]) : fallback;
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const matches = argument("matches", 1000);
const luck = argument("luck", DEFAULT_LUCK);
const shouldCheck = process.argv.includes("--check");

/** Mean of the five skills, without the form. */
const rating = (r: EngineRider) =>
  (r.strength + r.technique + r.fighting + r.reflex + r.condition) / 5;

const clubsWithSquad = CLUBS.filter((club) => clubRiders(club.id).length >= 8);

/** The club's default squad with the hidden form of the day, like `setupOf` in sim/match-setup.ts. */
function squadOf(clubId: string, seed: string): EngineRider[] {
  const pool = clubRiders(clubId).map((rider) => ({ ...toEngineRider(rider), age: rider.age }));
  return pickSquad(pool).map((rider) => ({ ...rider, dayForm: rollDayForm(seed, rider.id) }));
}

function setupOf(index: number): MatchSetup {
  const pick = createRng(`balance:pair:${index}`);
  const homeClub = clubsWithSquad[Math.floor(pick() * clubsWithSquad.length)]!;
  const awayChoices = clubsWithSquad.filter((club) => club.id !== homeClub.id);
  const awayClub = awayChoices[Math.floor(pick() * awayChoices.length)]!;
  const seed = `balance:${index}`;
  return {
    seed,
    luck,
    conditions: {
      trackLength: homeClub.stadium.trackLength,
      surface: surfaceOf(homeClub.stadium.surface),
      weather: rollWeather(createRng(`${seed}:weather`)),
    },
    home: squadOf(homeClub.id, seed),
    away: squadOf(awayClub.id, seed),
  };
}

function play() {
  const tally = new Map<string, RiderTally>();
  const paces: number[] = [];

  for (let index = 0; index < matches; index++) {
    const setup = setupOf(index);
    const ratings = new Map([...setup.home, ...setup.away].map((r) => [r.id, rating(r)]));

    for (const heat of simulateMatch(setup)) {
      if (heat.time) paces.push((4 * setup.conditions.trackLength) / heat.time);
      for (const result of heat.riders) {
        const entry = tally.get(result.riderId) ?? {
          rating: ratings.get(result.riderId)!,
          heats: 0,
          points: 0,
          wins: 0,
        };
        entry.heats += 1;
        entry.points += result.points + (result.bonus ? 1 : 0);
        entry.wins += result.position === 1 ? 1 : 0;
        tally.set(result.riderId, entry);
      }
    }
  }
  return { riders: [...tally.values()].filter((r) => r.heats >= MIN_HEATS), paces };
}

function summarize(riders: RiderTally[]): Bucket[] {
  return BUCKETS.map(([from, to]) => {
    const group = riders.filter((r) => r.rating >= from && r.rating < to);
    const mean = (value: (r: RiderTally) => number) =>
      group.length ? group.reduce((sum, r) => sum + value(r), 0) / group.length : NaN;
    return {
      label: to > 100 ? `${from}+` : `${from}-${to}`,
      riders: group.length,
      avgHeat: mean((r) => r.points / r.heats),
      winRate: mean((r) => r.wins / r.heats),
    };
  });
}

function runChecks(buckets: Bucket[], riders: RiderTally[], paces: number[]): Check[] {
  const top = buckets.at(-1)!;
  const bottom = buckets[0]!;
  const upper = buckets.at(-3)!; // 80-85
  const best = Math.max(...riders.map((r) => r.points / r.heats));
  const slowest = Math.min(...paces);
  const fastest = Math.max(...paces);
  const gap = top.avgHeat - upper.avgHeat;
  const rising = buckets.every((b, i) => i === 0 || b.avgHeat > buckets[i - 1]!.avgHeat);
  const replayed =
    JSON.stringify(simulateMatch(setupOf(0))) === JSON.stringify(simulateMatch(setupOf(0)));
  const inRange = (value: number, min: number, max: number) => value >= min && value <= max;

  return [
    {
      name: `AH of ${top.label} in 2.30-2.60`,
      ok: inRange(top.avgHeat, 2.3, 2.6),
      detail: top.avgHeat.toFixed(2),
    },
    {
      name: `wins of ${top.label} in 40-55%`,
      ok: inRange(top.winRate, 0.4, 0.55),
      detail: `${(top.winRate * 100).toFixed(0)}%`,
    },
    { name: "best single rider AH <= 2.70", ok: best <= 2.7, detail: best.toFixed(2) },
    {
      name: `AH of ${bottom.label} >= 0.45`,
      ok: bottom.avgHeat >= 0.45,
      detail: bottom.avgHeat.toFixed(2),
    },
    {
      name: `AH gap ${top.label} vs ${upper.label} <= 0.65`,
      ok: gap <= 0.65,
      detail: gap.toFixed(2),
    },
    {
      name: "AH rises with rating",
      ok: rising,
      detail: buckets.map((b) => b.avgHeat.toFixed(2)).join(" < "),
    },
    {
      name: "pace between 18 and 28 m/s",
      ok: slowest >= 18 && fastest <= 28,
      detail: `${slowest.toFixed(1)}-${fastest.toFixed(1)}`,
    },
    { name: "same seed = same match", ok: replayed, detail: "match 0 played twice" },
  ];
}

const { riders, paces } = play();
const buckets = summarize(riders);

console.log(`luck=${luck} matches=${matches} riders with ${MIN_HEATS}+ heats=${riders.length}`);
console.table(
  buckets.map((b) => ({
    rating: b.label,
    riders: b.riders,
    AH: Number(b.avgHeat.toFixed(2)),
    "wins %": Math.round(b.winRate * 100),
  })),
);
const best = riders
  .map((r) => r.points / r.heats)
  .sort((a, b) => b - a)
  .slice(0, 5);
console.log(`best 5 riders AH: ${best.map((value) => value.toFixed(2)).join(" ")}`);

if (shouldCheck) {
  const checks = runChecks(buckets, riders, paces);
  for (const check of checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}  ${check.name}  (${check.detail})`);
  }
  if (checks.some((check) => !check.ok)) process.exitCode = 1;
}
