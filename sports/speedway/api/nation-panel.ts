import { sportPath } from "@/lib/paths";
import type { NationStatsSource } from "@/sports/speedway/competitions-config";
import {
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";
import {
  nationFixtureLabel,
  nationFixtures,
  nationRiders,
  NATION_SOURCE_TAGS,
} from "@/sports/speedway/sim/nation-panel";
import { readMatches } from "@/sports/speedway/sim/results-store";
import { computeRiderStats, emptyTeamStats } from "@/sports/speedway/sim/stats";
import type { LeagueRider } from "@/sports/speedway/types/league";
import type { ClubPanelData, ClubPanelGame, ClubPanelPart } from "./club-panel";
import { mapRawRiderToLeagueRider } from "./league";

const NATION_BY_CODE = new Map(NATIONS.map((nation) => [nation.code, nation]));
const NATION_FIXTURES = [...SEASON_FIXTURES, ...NATION_GAMES_FIXTURES];

/**
 * Everything the nation aside shows for one nation, from one nation competition only: the same
 * shape as the club aside. The nation comes from the code in the competition context (?team=),
 * never from the clubs. Null for an unknown code.
 *
 * Fours and Pairs return empty data (no matches, no riders), never an error.
 */
export async function getNationPanelData(
  nationCode: string,
  source: NationStatsSource,
  parts: readonly ClubPanelPart[] = [],
): Promise<ClubPanelData | null> {
  const nation = NATION_BY_CODE.get(nationCode);
  if (!nation) return null;
  const wanted = new Set(parts);

  const games: ClubPanelGame[] = wanted.has("games")
    ? nationFixtures(source, nation.code, NATION_FIXTURES).map((fixture): ClubPanelGame => {
        const home = fixture.homeId === nation.code;
        const opponentId = home ? fixture.awayId : fixture.homeId;
        return {
          id: fixture.id,
          href: sportPath("speedway", `matches/${fixture.id}`),
          label: nationFixtureLabel(source, fixture),
          home,
          opponent: NATION_BY_CODE.get(opponentId)?.name ?? opponentId,
          // TODO: from the stored match once Nations are simulated.
          score: null,
        };
      })
    : [];

  const raw = wanted.has("riders") ? nationRiders(source, nation.code, RIDERS) : [];
  const tag = NATION_SOURCE_TAGS[source];
  const stats: ReturnType<typeof computeRiderStats> =
    raw.length > 0
      ? computeRiderStats(await readMatches(), (fixture) => fixture.competitionId === tag)
      : new Map();
  const riders: LeagueRider[] = raw.map((rider) => mapRawRiderToLeagueRider(rider, stats.get(rider.id)));

  return {
    source,
    team: {
      id: nation.code,
      name: nation.name,
      short: nation.code,
      color: nation.color,
      icon: nation.code,
    },
    // TODO: place and stats from the Nations table (computeTeamStats with the tag filter) after the simulation.
    place: "–",
    stats: emptyTeamStats(),
    riders,
    games,
  };
}