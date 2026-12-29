import { createRng } from "../../engine/v1/rng";
import type { Rider } from "../../data/schema";

/** Clubs below this number of juniors get new riders at the start of a season. */
export const MIN_JUNIORS = 3;
export const NEW_JUNIOR_AGE = 16;
/** Range of every skill of a new junior (the young riders of season 2 are mostly inside it). */
const SKILL_FROM = 52;
const SKILL_TO = 68;

export type JuniorClub = { id: string; short: string; fullName: string; regionId: string };
export type JuniorRegion = { id: string; short: string };

/** A stable uuid made from the seed, so the preview and the saved season have the same rider. */
function uuidOf(rng: () => number): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(rng() * 16).toString(16));
  hex[12] = "4";
  hex[16] = "8";
  const text = hex.join("");
  return [
    text.slice(0, 8),
    text.slice(8, 12),
    text.slice(12, 16),
    text.slice(16, 20),
    text.slice(20),
  ].join("-");
}

/**
 * New riders of every club with fewer than MIN_JUNIORS juniors. Names are mixed from the names
 * already in the game (edit them in Teams > Riders), the nation is the nation of the club's region.
 */
export function newJuniors(input: {
  riders: readonly Rider[];
  clubs: readonly JuniorClub[];
  regions: readonly JuniorRegion[];
  juniorMaxAge: number;
  seed: string;
}): Rider[] {
  const { riders, clubs, regions, juniorMaxAge, seed } = input;
  const firstNames = [...new Set(riders.map((r) => r.firstName))].sort();
  const lastNames = [...new Set(riders.map((r) => r.lastName))].sort();
  const taken = new Set(riders.map((r) => `${r.firstName} ${r.lastName}`));
  const added: Rider[] = [];

  for (const club of [...clubs].sort((a, b) => a.id.localeCompare(b.id))) {
    const squad = riders.filter((r) => r.clubId === club.id || r.clubId === club.short);
    const juniors = squad.filter((r) => r.age <= juniorMaxAge).length;
    const nation = regions.find((region) => region.id === club.regionId)?.short;
    if (!nation) throw new Error(`${club.id}: no nation for region ${club.regionId}`);

    for (let n = juniors + 1; n <= MIN_JUNIORS; n++) {
      const rng = createRng(`${seed}:${club.id}:${n}`);
      const pick = (list: string[]) => list[Math.floor(rng() * list.length)]!;
      const skill = () => SKILL_FROM + Math.floor(rng() * (SKILL_TO - SKILL_FROM + 1));
      let firstName = pick(firstNames);
      let lastName = pick(lastNames);
      while (taken.has(`${firstName} ${lastName}`)) {
        firstName = pick(firstNames);
        lastName = pick(lastNames);
      }
      taken.add(`${firstName} ${lastName}`);
      added.push({
        id: uuidOf(rng),
        firstName,
        lastName,
        age: NEW_JUNIOR_AGE,
        strength: skill(),
        technique: skill(),
        fighting: skill(),
        reflex: skill(),
        condition: skill(),
        form: 100,
        club: squad[0]?.club || club.fullName,
        clubId: squad[0]?.clubId ?? club.id,
        nation,
      });
    }
  }
  return added;
}
