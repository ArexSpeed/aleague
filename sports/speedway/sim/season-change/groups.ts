export function dealGroups(
  clubIdsBestFirst: readonly string[],
  groups: readonly { id: string; size: number }[],
): Map<string, string> {
  const total = groups.reduce((sum, group) => sum + group.size, 0);
  if (clubIdsBestFirst.length !== total) {
    throw new Error(`${clubIdsBestFirst.length} clubs for groups of ${total}`);
  }
  const dealt = new Map<string, string>();
  const used = new Map(groups.map((group) => [group.id, 0]));
  let index = 0;
  for (const clubId of clubIdsBestFirst) {
    for (;;) {
      const round = Math.floor(index / groups.length);
      const slot = index % groups.length;
      const group = groups[round % 2 === 0 ? slot : groups.length - 1 - slot]!;
      index++;
      if (used.get(group.id)! < group.size) {
        used.set(group.id, used.get(group.id)! + 1);
        dealt.set(clubId, group.id);
        break;
      }
    }
  }
  return dealt;
}
