import { sportPath } from "@/lib/paths";
import type { NationStatsSource } from "@/sports/speedway/competitions-config";
import {
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";
import {
  isMultiNation,
  nationFixtureLabel,
  nationFixtures,
  NATION_SOURCE_TAGS,
} from "@/sports/speedway/sim/nation-panel";
import { resolveNationGames } from "@/sports/speedway/sim/nation-games";
import { squadKindOf } from "@/sports/speedway/sim/national-squad";
import { getSquad } from "@/sports/speedway/sim/national-squad-store";
import { readSummaries } from "@/sports/speedway/sim/results-store";
import type { TeamEventTag } from "@/sports/speedway/sim/team-event/ids";
import { loadResolveInput } from "@/sports/speedway/sim/team-event/context";
import {
  computeEventRiderStats,
  computeNationEventPanel,
  type NationEventPanel,
} from "@/sports/speedway/sim/team-event/stats";
import { computeRiderStats, emptyTeamStats } from "@/sports/speedway/sim/stats";
import type { LeagueRider } from "@/sports/speedway/types/league";
import type { ClubPanelData, ClubPanelGame, ClubPanelPart } from "./club-panel";
import { mapRawRiderToLeagueRider } from "./league";

const NATION_BY_CODE = new Map(NATIONS.map((nation) => [nation.code, nation]));
const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
const NATION_FIXTURES = [...SEASON_FIXTURES, ...NATION_GAMES_FIXTURES];

/**
 * Everything the nation aside shows for one nation, from one nation competition only: the same
 * shape as the club aside. The nation comes from the code in the competition context (?team=),
 * never from the clubs. Null for an unknown code.
 *
 * Riders are the national squad of the source (junior squad for the junior sources, open squad for the rest),
 * with numbers from the matches of that source only. Fours and Pairs read them from the team event records.
 * Fours and Pairs also return `event` (place, stats and games of the nation in their matches); the
 * club-shaped `stats` and `games` stay empty there, because Won / Draw / Lose do not fit a tournament.
 */
export type NationPanelData = ClubPanelData & { event: NationEventPanel | null };

export async function getNationPanelData(
  nationCode: string,
  source: NationStatsSource,
  parts: readonly ClubPanelPart[] = [],
): Promise<NationPanelData | null> {
  const nation = NATION_BY_CODE.get(nationCode);
  if (!nation) return null;
  const wanted = new Set(parts);

  // The knockout of Nation Games gets its nations from the results.
  const drawn =
    wanted.has("games") && source === "games"
      ? resolveNationGames(await readSummaries()).participants
      : null;
  const fixtures = drawn
    ? NATION_FIXTURES.map((fixture) => ({ ...fixture, ...drawn.get(fixture.id) }))
    : NATION_FIXTURES;

  const games: ClubPanelGame[] = wanted.has("games")
    ? nationFixtures(source, nation.code, fixtures).map((fixture): ClubPanelGame => {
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

  const tag = NATION_SOURCE_TAGS[source];
  const squad = wanted.has("riders") ? await getSquad(nation.code, squadKindOf(tag)) : null;
  const raw = (squad?.riderIds ?? []).map((id) => RIDER_BY_ID.get(id)!);
  // Team events: one load of the competition feeds the panel and the riders.
  const eventInput = isMultiNation(source) ? await loadResolveInput(tag as TeamEventTag) : null;
  const stats: ReturnType<typeof computeRiderStats> =
    raw.length === 0
      ? new Map()
      : eventInput
        ? computeEventRiderStats(eventInput.stored, tag as TeamEventTag)
        : computeRiderStats(await readSummaries(), (fixture) => fixture.competitionId === tag);
  const riders: LeagueRider[] = raw.map((rider) =>
    mapRawRiderToLeagueRider(rider, stats.get(rider.id)),
  );
  const event = eventInput ? computeNationEventPanel(eventInput, nation.code) : null;

  return {
    source,
    team: {
      id: nation.code,
      name: nation.name,
      short: nation.code,
      color: nation.color,
      icon: nation.code,
    },
    place: event?.stats.place ?? "–",
    stats: emptyTeamStats(),
    riders,
    games,
    event,
  };
}
