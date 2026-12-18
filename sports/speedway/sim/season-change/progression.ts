import { createRng } from "../../engine/v1/rng";

export const PROGRESSION_SKILLS = [
  "strength",
  "technique",
  "fighting",
  "reflex",
  "condition",
] as const;
export type ProgressionSkill = (typeof PROGRESSION_SKILLS)[number];

export const SKILL_MIN = 1;
export const SKILL_MAX = 99;

export type AgeBand = { maxAge: number; min: number; max: number };

export const AGE_BANDS: readonly AgeBand[] = [
  { maxAge: 23, min: 1, max: 4 },
  { maxAge: 32, min: -1, max: 1 },
  { maxAge: Infinity, min: -3, max: 0 },
];

export type ProgressionRider = { id: string; age: number } & Record<ProgressionSkill, number>;

export const bandOf = (age: number): AgeBand => AGE_BANDS.find((band) => age <= band.maxAge)!;

const clamp = (value: number) => Math.min(SKILL_MAX, Math.max(SKILL_MIN, value));

export function progressRider<T extends ProgressionRider>(rider: T, seed: string): T {
  const band = bandOf(rider.age);
  const rng = createRng(`${seed}:${rider.id}`);
  const next: T = { ...rider, age: rider.age + 1 };
  for (const skill of PROGRESSION_SKILLS) {
    const change = band.min + Math.floor(rng() * (band.max - band.min + 1));
    next[skill] = clamp(rider[skill] + change) as T[ProgressionSkill];
  }
  return next;
}

export const progressRiders = <T extends ProgressionRider>(
  riders: readonly T[],
  seed: string,
): T[] => riders.map((rider) => progressRider(rider, seed));
