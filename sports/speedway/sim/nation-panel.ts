import type { NationStatsSource } from "../competitions-config";

/**
 * Pure rules behind the nation aside. api/nation-panel.ts only calls them, and
 * scripts/check-nation-panel.ts tests them on the season data. No I/O here.
 */

/** Juniors of a nation: this age or younger. */
export const NATION_JUNIOR_MAX_AGE = 21;

/** Competition tag of each source: `<kind>-<competition>`. */
export const NATION_SOURCE_TAGS: Record<NationStatsSource, string> = {
  league: "nation-league",
  junior: "nation-junior",
  games: "nation-games",
  fours: "nation-fours",
  pairs: "nation-pairs",
};

/** Fours and Pairs are multi-nation matches with no home/away sides and no squads yet. */
const isMultiNation = (source: NationStatsSource) => source === "fours" || source === "pairs";

type PanelFixture = {
  id: string;
  competitionId: string;
  matchday: number;
  homeId: string;
  awayId: string;
};

/** Matches of one nation in one source, in matchday order. Empty for Fours and Pairs. */
export function nationFixtures<T extends PanelFixture>(
  source: NationStatsSource,
  nationCode: string,
  fixtures: readonly T[],
): T[] {
  if (isMultiNation(source)) return [];
  const tag = NATION_SOURCE_TAGS[source];
  return fixtures
    .filter(
      (fixture) =>
        fixture.competitionId === tag &&
        (fixture.homeId === nationCode || fixture.awayId === nationCode),
    )
    .sort((a, b) => a.matchday - b.matchday);
}

/** Short label of a match in the Games tab: "R3" in League and Junior; "G1".."G3", "SF", "3rd", "Final" in Games. */
export function nationFixtureLabel(
  source: NationStatsSource,
  fixture: { id: string; matchday: number },
): string {
  if (source !== "games") return `R${fixture.matchday}`;
  const group = /-group-(\d+)-/.exec(fixture.id);
  if (group) return `G${Number(group[1])}`;
  if (fixture.id.includes("-semi-")) return "SF";
  if (fixture.id.endsWith("-third")) return "3rd";
  if (fixture.id.endsWith("-final")) return "Final";
  return `R${fixture.matchday}`;
}

/**
 * Riders of one nation in one source, strongest first. Junior: only age <= NATION_JUNIOR_MAX_AGE.
 * Empty for Fours and Pairs. TODO: after the squad selection task, the squad of the nation instead of every rider.
 */
export function nationRiders<T extends { nation?: string | undefined; age: number; strength: number }>(
  source: NationStatsSource,
  nationCode: string,
  riders: readonly T[],
): T[] {
  if (isMultiNation(source)) return [];
  return riders
    .filter((rider) => rider.nation === nationCode)
    .filter((rider) => source !== "junior" || rider.age <= NATION_JUNIOR_MAX_AGE)
    .sort((a, b) => b.strength - a.strength);
}