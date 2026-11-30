import { createRng } from "../../engine/v1/rng";
import type { RegioDefinition, RegioGroup } from "../../types/regio";

/**
 * Club numbers 1-N inside a group: a deterministic draw. The ids are sorted first, so the result does not
 * depend on the order of clubs.json, only on the seed. This is the one function to replace
 * when the numbers get another rule (seeding, a manual list).
 */
export function numberClubs(clubIds: readonly string[], seed: string): string[] {
  const ids = [...clubIds].sort();
  const rng = createRng(seed);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ids[i]!;
    ids[i] = ids[j]!;
    ids[j] = tmp;
  }
  return ids;
}

/** Groups of the tournament: clubs of each region, numbered. Pure; the same input always gives the same groups. */
export function buildRegioGroups(
  clubs: readonly { id: string; regionId: string }[],
  def: RegioDefinition,
): RegioGroup[] {
  return def.groups.map((group) => {
    const inRegion = clubs
      .filter((club) => club.regionId === group.regionId)
      .map((club) => club.id);
    return {
      number: group.number,
      regionId: group.regionId,
      clubIds: group.clubOrder
        ? [...group.clubOrder]
        : numberClubs(inRegion, `${def.numbering.seed}-${group.number}`),
    };
  });
}
