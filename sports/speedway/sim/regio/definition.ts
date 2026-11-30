import type { RegioDefinition } from "../../types/regio";

/** Checks regio.json against the real clubs. Throws on start, like the cup does. */
export function assertRegioDefinition(
  def: RegioDefinition,
  clubs: readonly { id: string; regionId: string }[],
) {
  const errors: string[] = [];
  const size = def.groupSize;

  def.groups.forEach((group, i) => {
    if (group.number !== i + 1)
      errors.push(`group ${i + 1}: expected number ${i + 1}, got ${group.number}`);
    const inRegion = clubs
      .filter((club) => club.regionId === group.regionId)
      .map((club) => club.id);
    if (inRegion.length !== size) {
      errors.push(`region "${group.regionId}": expected ${size} clubs, got ${inRegion.length}`);
    }
    if (group.clubOrder) {
      const same =
        group.clubOrder.length === inRegion.length &&
        [...group.clubOrder].sort().join() === [...inRegion].sort().join();
      if (!same)
        errors.push(`group ${group.number}: clubOrder is not the clubs of "${group.regionId}"`);
    }
  });

  const regions = def.groups.map((group) => group.regionId);
  if (new Set(regions).size !== regions.length) errors.push("a region is used by two groups");

  const inGroups = def.groups.length * size;
  if (inGroups !== clubs.length)
    errors.push(`groups hold ${inGroups} clubs, there are ${clubs.length}`);

  if (def.rounds.length !== size) errors.push(`rounds: expected ${size}, got ${def.rounds.length}`);
  if (def.final.size !== 4)
    errors.push(`final: a four-team match needs 4 clubs, got ${def.final.size}`);

  const hosted = new Map<number, number>();
  const played = new Map<number, number>();
  const meetings = new Map<string, number>();

  def.rounds.forEach((round, i) => {
    if (round.id !== `r${i + 1}`)
      errors.push(`round ${i + 1}: expected id "r${i + 1}", got "${round.id}"`);
    const numbers = [round.host, ...round.guests];
    if (new Set(numbers).size !== numbers.length)
      errors.push(`${round.id}: a club is listed twice`);
    if (numbers.some((n) => n > size)) errors.push(`${round.id}: club number above ${size}`);

    hosted.set(round.host, (hosted.get(round.host) ?? 0) + 1);
    for (const n of numbers) played.set(n, (played.get(n) ?? 0) + 1);
    const sorted = [...numbers].sort((a, b) => a - b);
    sorted.forEach((a, x) =>
      sorted.slice(x + 1).forEach((b) => {
        const key = `${a}-${b}`;
        meetings.set(key, (meetings.get(key) ?? 0) + 1);
      }),
    );
  });

  for (let n = 1; n <= size; n++) {
    if (hosted.get(n) !== 1)
      errors.push(`club ${n} hosts ${hosted.get(n) ?? 0} times, expected once`);
  }
  if (new Set(played.values()).size > 1) errors.push("clubs ride a different number of matches");
  const counts = [...meetings.values()];
  if (meetings.size !== (size * (size - 1)) / 2) errors.push("not every pair of clubs meets");
  if (counts.length > 0 && Math.max(...counts) - Math.min(...counts) > 1) {
    errors.push("a pair of clubs meets more than one time more often than another");
  }

  if (errors.length > 0) throw new Error(`regio.json: ${errors.join("; ")}`);
}
