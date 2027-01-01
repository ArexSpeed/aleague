/** Medal table over many seasons. Pure: no I/O. */

export type PlaceEntry = {
  season: string;
  competitionId: string;
  /** Club id, nation code or rider id. */
  holderId: string;
  place: number;
};

export type MedalRow = {
  holderId: string;
  /** Holders with the same medals share a position. */
  pos: number;
  gold: number;
  silver: number;
  bronze: number;
  total: number;
};

export function buildMedalTable(entries: readonly PlaceEntry[]): MedalRow[] {
  const rows = new Map<string, Omit<MedalRow, "pos">>();
  for (const { holderId, place } of entries) {
    const medal = place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
    if (!medal) continue;
    const row = rows.get(holderId) ?? { holderId, gold: 0, silver: 0, bronze: 0, total: 0 };
    row[medal] += 1;
    row.total += 1;
    rows.set(holderId, row);
  }

  const compare = (a: Omit<MedalRow, "pos">, b: Omit<MedalRow, "pos">) =>
    b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze;
  const sorted = [...rows.values()].sort(
    (a, b) => compare(a, b) || a.holderId.localeCompare(b.holderId),
  );

  const table: MedalRow[] = [];
  for (const [index, row] of sorted.entries()) {
    const previous = table.at(-1);
    table.push({
      ...row,
      pos: previous && compare(previous, row) === 0 ? previous.pos : index + 1,
    });
  }
  return table;
}
