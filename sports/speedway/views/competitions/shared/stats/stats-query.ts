import { firstParam, type RawSearchParams } from "@/lib/url-state";
import type { Metrics } from "@/components/toggle/metrics-toggle";
import type { Venue } from "@/components/toggle/venue-toggle";
import type { LeagueRiderWithSkills } from "@/sports/speedway/types/league";
import { getRiderStats } from "./rider-stats";
import { getSkillAverage } from "./skill-average";

/**
 * Sorting and filtering of the Stats tabs. The state lives in the URL, shared by League, Cup,
 * SuperCup, Tournaments and Nation events. Pure: no I/O, used on the server and in the dialog.
 */

export const STATS_SORTS = [
  { id: "avgHeat", label: "AVH" },
  { id: "points", label: "Points" },
  { id: "avgMatch", label: "Avg match" },
  { id: "heats", label: "Heats" },
  { id: "matches", label: "Matches" },
  { id: "bonus", label: "Bonus" },
  { id: "age", label: "Age" },
] as const;

export const SKILL_SORTS = [
  { id: "avg", label: "AVG" },
  { id: "strength", label: "Strength" },
  { id: "technique", label: "Technique" },
  { id: "fighting", label: "Fighting" },
  { id: "reflex", label: "Reflex" },
  { id: "condition", label: "Condition" },
  { id: "age", label: "Age" },
] as const;

export type SortId = (typeof STATS_SORTS)[number]["id"] | (typeof SKILL_SORTS)[number]["id"];
export type SortDirection = "asc" | "desc";

/** Numeric "from / to" filters. Each key is a URL param. */
export const NUMBER_KEYS = [
  "ageMin",
  "ageMax",
  "ptsMin",
  "ptsMax",
  "avhMin",
  "avhMax",
  "matchesMin",
  "heatsMin",
  "strengthMin",
  "techniqueMin",
  "fightingMin",
  "reflexMin",
  "conditionMin",
  "skillMin",
] as const;

export type NumberKey = (typeof NUMBER_KEYS)[number];

export const STATS_QUERY_KEYS = [...NUMBER_KEYS, "clubs", "sort", "dir"] as const;

/** Only the params that are set. An empty object is the base state. */
export type StatsQuery = Partial<Record<(typeof STATS_QUERY_KEYS)[number], string>>;

export type ClubOption = { id: string; name: string };

const SORT_IDS: readonly string[] = [...STATS_SORTS, ...SKILL_SORTS].map((sort) => sort.id);

/** Keeps the valid values only, anything else in the URL is ignored. */
export function parseStatsQuery(raw: RawSearchParams): StatsQuery {
  const query: StatsQuery = {};
  for (const key of NUMBER_KEYS) {
    const value = firstParam(raw[key])?.trim();
    if (value && Number.isFinite(Number(value))) query[key] = value;
  }
  const clubs = firstParam(raw.clubs);
  if (clubs) query.clubs = clubs;
  const sort = firstParam(raw.sort);
  if (sort && SORT_IDS.includes(sort)) query.sort = sort;
  if (firstParam(raw.dir) === "asc") query.dir = "asc";
  return query;
}

export function sortOptions(metrics: Metrics) {
  return metrics === "skills" ? SKILL_SORTS : STATS_SORTS;
}

/** The sort really used: a key of the other view falls back to AVH (Stats) or AVG (Skills). */
export function resolveSort(
  query: StatsQuery,
  metrics: Metrics,
): { sort: SortId; dir: SortDirection } {
  const found = sortOptions(metrics).find((option) => option.id === query.sort);
  return found
    ? { sort: found.id, dir: query.dir === "asc" ? "asc" : "desc" }
    : { sort: metrics === "skills" ? "avg" : "avgHeat", dir: "desc" };
}

/** Number of active filters, shown on the filter button (sorting does not count). */
export function countFilters(query: StatsQuery): number {
  return NUMBER_KEYS.filter((key) => query[key] !== undefined).length + (query.clubs ? 1 : 0);
}

/** Clubs (or nations) present in the list, A-Z. */
export function clubOptions(riders: readonly LeagueRiderWithSkills[]): ClubOption[] {
  const clubs = new Map(riders.map((rider) => [rider.teamId, rider.teamName]));
  return [...clubs]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function filterRiders(
  riders: readonly LeagueRiderWithSkills[],
  query: StatsQuery,
  venue: Venue,
): LeagueRiderWithSkills[] {
  const within = (value: number, min?: string, max?: string) =>
    (min === undefined || value >= Number(min)) && (max === undefined || value <= Number(max));

  // Clubs that are not in this list (e.g. after switching the league) are ignored.
  const present = new Set(riders.map((rider) => rider.teamId));
  const clubs = new Set(query.clubs?.split(",").filter((id) => present.has(id)));

  return riders.filter((rider) => {
    const stats = getRiderStats(rider, venue);
    const { skills } = rider;
    return (
      (clubs.size === 0 || clubs.has(rider.teamId)) &&
      within(rider.age, query.ageMin, query.ageMax) &&
      within(stats.points, query.ptsMin, query.ptsMax) &&
      within(stats.avgHeat, query.avhMin, query.avhMax) &&
      within(stats.matches, query.matchesMin) &&
      within(stats.heats, query.heatsMin) &&
      within(skills.strength, query.strengthMin) &&
      within(skills.technique, query.techniqueMin) &&
      within(skills.fighting, query.fightingMin) &&
      within(skills.reflex, query.reflexMin) &&
      within(skills.condition, query.conditionMin) &&
      within(getSkillAverage(skills), query.skillMin)
    );
  });
}

export function sortRiders(
  riders: readonly LeagueRiderWithSkills[],
  query: StatsQuery,
  metrics: Metrics,
  venue: Venue,
): LeagueRiderWithSkills[] {
  const { sort, dir } = resolveSort(query, metrics);
  const value = (rider: LeagueRiderWithSkills): number => {
    if (sort === "age") return rider.age;
    if (sort === "avg") return getSkillAverage(rider.skills);
    if (
      sort === "strength" ||
      sort === "technique" ||
      sort === "fighting" ||
      sort === "reflex" ||
      sort === "condition"
    ) {
      return rider.skills[sort];
    }
    return getRiderStats(rider, venue)[sort];
  };
  const tieBreak = (a: LeagueRiderWithSkills, b: LeagueRiderWithSkills) => {
    if (metrics === "skills") return getSkillAverage(b.skills) - getSkillAverage(a.skills);
    const x = getRiderStats(a, venue);
    const y = getRiderStats(b, venue);
    return y.avgHeat - x.avgHeat || y.points - x.points || y.heats - x.heats;
  };
  const sign = dir === "asc" ? 1 : -1;

  return [...riders].sort(
    (a, b) =>
      sign * (value(a) - value(b)) || tieBreak(a, b) || a.lastName.localeCompare(b.lastName),
  );
}
