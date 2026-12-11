import type { NationStatsSource } from "../competitions-config";

/**
 * Pure rules behind the nation aside. api/nation-panel.ts only calls them, and
 * scripts/check-nation-panel.ts tests them on the season data. No I/O here.
 */

/** Competition tag of each source: `<kind>-<competition>`. */
export const NATION_SOURCE_TAGS: Record<NationStatsSource, string> = {
  league: "nation-league",
  junior: "nation-junior",
  games: "nation-games",
  fours: "nation-fours",
  "junior-fours": "nation-junior-fours",
  pairs: "nation-pairs",
  "junior-pairs": "nation-junior-pairs",
};

/** The four sources of the multi-nation matches (team events), seniors and juniors apart. */
const EVENT_SOURCES = ["fours", "junior-fours", "pairs", "junior-pairs"] as const;
export type NationEventSource = (typeof EVENT_SOURCES)[number];

/** Fours and Pairs have no home/away sides: their matches are read from the team event records. */
export const isMultiNation = (source: NationStatsSource): source is NationEventSource =>
  (EVENT_SOURCES as readonly string[]).includes(source);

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