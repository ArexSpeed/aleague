/**
 * The season the app runs now. It starts as season 2 (repo files) and is changed by
 * `switchSeason` (data/season.ts) on the server and by SeasonScope on the client.
 * No season data here, so client code can import it.
 */
export type SeasonId = `season-${number}`;

/** Used when the database has no newer season. */
export const DEFAULT_SEASON_ID: SeasonId = "season-2";

/** "season-2" -> "2": the number used in `s<season>-<fixture id>` and in the URL. */
export const seasonNumber = (id: string) => id.replace("season-", "");

export let CURRENT_SEASON_ID: SeasonId = DEFAULT_SEASON_ID;
export let CURRENT_SEASON_NUMBER = seasonNumber(CURRENT_SEASON_ID);

const listeners: (() => void)[] = [];

export function setCurrentSeason(id: SeasonId) {
  CURRENT_SEASON_ID = id;
  CURRENT_SEASON_NUMBER = seasonNumber(id);
  for (const refresh of listeners) refresh();
}

/*
 * Module-level values built from season data must use these helpers instead of `new Map(...)`,
 * otherwise they keep the season that was current when the module was loaded.
 * The object stays the same, its content is replaced after a season switch.
 */
export function seasonMap<K, V>(entries: () => Iterable<readonly [K, V]>): Map<K, V> {
  const map = new Map(entries());
  listeners.push(() => {
    map.clear();
    for (const [key, value] of entries()) map.set(key, value);
  });
  return map;
}

export function seasonSet<T>(values: () => Iterable<T>): Set<T> {
  const set = new Set(values());
  listeners.push(() => {
    set.clear();
    for (const value of values()) set.add(value);
  });
  return set;
}

export function seasonArray<T>(values: () => T[]): T[] {
  const array = values();
  listeners.push(() => array.splice(0, array.length, ...values()));
  return array;
}
