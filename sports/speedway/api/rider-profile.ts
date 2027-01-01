import { cache } from "react";

import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { GRAND_PRIX_DEFINITION, INDIVIDUAL_DEFINITION } from "@/sports/speedway/data/season";
import type { SeasonId } from "@/sports/speedway/data/seasons";
import { historyMatchId, seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { FIXTURE_BY_ID } from "@/sports/speedway/sim/match-setup";
import { participantOf } from "@/sports/speedway/sim/participants";
import { buildRiderNumbers, type RiderBuildInput } from "@/sports/speedway/sim/rider-profile/build";
import { fixtureInfo } from "@/sports/speedway/sim/rider-profile/fixture-info";
import { readRecordsByPrefix, readSummaries } from "@/sports/speedway/sim/results-store";
import { storedTournamentSchema, type StoredTournament } from "@/sports/speedway/types/individual";
import {
  RIDER_COMPETITIONS,
  type RiderCompetitionId,
  type RiderMatchRef,
  type RiderNumbers,
  type RiderSeasonFile,
  type RiderStatLine,
} from "@/sports/speedway/types/rider-profile";
import { storedTeamEventSchema, type StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { getHistoryPart, getHistorySeasons } from "./history-store";
import { matchHref } from "./match-links";
import { getSeasonRider, seasonLabel } from "./roster";
import { SEASON_IDS } from "@/sports/speedway/data/seasons";

const COMPETITION = new Map(RIDER_COMPETITIONS.map((item) => [item.id as string, item]));

async function finishedSeason(season: SeasonId) {
  return (await getHistorySeasons()).find((id) => seasonIdOf(id) === season);
}

/** Season 1 from the repo (loaded only when it is shown), later seasons from the database. */
export async function loadRiderSeasonFile(
  season: HistorySeasonId,
): Promise<RiderSeasonFile | null> {
  if (season === "1") {
    const file = await import("@/sports/speedway/data/history/season-1-riders.json");
    return file.default as unknown as RiderSeasonFile;
  }
  return getHistoryPart(season, "riders");
}

/** Which records of the live season a tab needs; the others are not read at all. */
type Part = "matches" | "events" | "tournaments";

const readEvents = cache(async (): Promise<[string, StoredTeamEvent][]> => {
  const records = await readRecordsByPrefix("event-");
  return [...records].flatMap(([id, data]): [string, StoredTeamEvent][] => {
    const parsed = storedTeamEventSchema.safeParse(data);
    return parsed.success ? [[id.slice("event-".length), parsed.data]] : [];
  });
});

const readTournaments = cache(async (): Promise<[string, StoredTournament][]> => {
  const records = await readRecordsByPrefix("individual-");
  // Cycle and field records are lists of riders, they do not parse as tournaments.
  return [...records].flatMap(([id, data]): [string, StoredTournament][] => {
    const parsed = storedTournamentSchema.safeParse(data);
    return parsed.success ? [[id, parsed.data]] : [];
  });
});

/** The current season, counted from the stored records. A failed read leaves that part empty. */
async function buildLive(parts: readonly Part[]) {
  const input: RiderBuildInput = {
    individual: INDIVIDUAL_DEFINITION,
    grandPrix: GRAND_PRIX_DEFINITION,
    sidesOf: (fixtureId, match) => {
      if (match.homeId && match.awayId) return { homeId: match.homeId, awayId: match.awayId };
      const fixture = FIXTURE_BY_ID.get(fixtureId);
      return fixture?.homeId && fixture.awayId ? fixture : null;
    },
  };
  const safe = <T>(read: Promise<T>) =>
    read.catch((error: unknown) => {
      console.error("rider profile read failed", error);
      return undefined;
    });
  const hasDatabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (parts.includes("matches")) input.matches = await safe(readSummaries());
  if (hasDatabase && parts.includes("events")) input.events = await safe(readEvents());
  if (hasDatabase && parts.includes("tournaments")) {
    input.tournaments = await safe(readTournaments());
  }
  return buildRiderNumbers(input);
}

async function numbersOf(
  season: SeasonId,
  riderId: string,
  parts: readonly Part[],
): Promise<RiderNumbers & { matches: Record<string, RiderMatchRef> }> {
  const finished = await finishedSeason(season);
  const data = (finished && (await loadRiderSeasonFile(finished))) || (await buildLive(parts));
  const riders = data.riders instanceof Map ? data.riders.get(riderId) : data.riders[riderId];
  return { stats: riders?.stats ?? [], games: riders?.games ?? [], matches: data.matches };
}

export type RiderStatView = RiderStatLine & { label: string; badge: string };

export async function getRiderStatLines(
  season: SeasonId,
  riderId: string,
): Promise<RiderStatView[]> {
  const { stats } = await numbersOf(season, riderId, ["matches", "events", "tournaments"]);
  return stats.map((line) => {
    const { label, badge } = COMPETITION.get(line.competition)!;
    return { ...line, label, badge };
  });
}

export type RiderGameView = {
  id: string;
  href: string;
  round: string;
  home: string;
  away: string;
  /** Side of the rider. */
  side: "home" | "away";
  homeScore: number;
  awayScore: number;
  heats: number;
  points: number;
  bonus: number;
};

export type RiderGameGroup = {
  competition: RiderCompetitionId;
  label: string;
  badge: string;
  games: RiderGameView[];
};

/** Two-team matches of the rider, one group per competition, rounds in order. */
export async function getRiderGames(season: SeasonId, riderId: string): Promise<RiderGameGroup[]> {
  const { games, matches } = await numbersOf(season, riderId, ["matches"]);
  const finished = await finishedSeason(season);
  const groups = new Map<RiderCompetitionId, RiderGameGroup>();

  for (const [fixtureId, side, heats, points, bonus] of games) {
    const info = fixtureInfo(fixtureId);
    const match = matches[fixtureId];
    if (!info || !match) continue;
    const [homeId, awayId, homeScore, awayScore] = match;
    const short = (ref: string) => participantOf(info.competition, ref)?.short ?? ref;

    let group = groups.get(info.competition);
    if (!group) {
      const { label, badge } = COMPETITION.get(info.competition)!;
      groups.set(
        info.competition,
        (group = { competition: info.competition, label, badge, games: [] }),
      );
    }
    group.games.push({
      id: fixtureId,
      href: matchHref(finished ? historyMatchId(finished, fixtureId) : fixtureId),
      round: info.round,
      home: short(homeId),
      away: short(awayId),
      side: side === 0 ? "home" : "away",
      homeScore,
      awayScore,
      heats,
      points,
      bonus,
    });
  }

  return [...groups.values()];
}

export type RiderSeasonHonours = {
  seasonId: SeasonId;
  seasonLabel: string;
  /** False = the season is still running: club and nation medals come when it ends. */
  finished: boolean;
  medals: { id: string; label: string; place: 1 | 2 | 3 }[];
  wins: { id: string; label: string; count: number }[];
};

/** "cup-cup" -> "Cup", "individual-country-ark-open" -> "National Championship (ARK)". */
function medalLabel(competitionId: string): string {
  const regio = /^tournaments-regio-g(\d+)$/.exec(competitionId);
  if (regio) return `Regio group ${regio[1]}`;
  const country = /^individual-country-([a-z]{3})-(junior|open)$/.exec(competitionId);
  if (country) {
    const base = COMPETITION.get(`country-${country[2]}`)!.label;
    return `${base} (${country[1]!.toUpperCase()})`;
  }
  const id = competitionId.replace(/^cup-(cup|supercup)$/, "$1").replace(/^individual-gp-/, "gp-");
  return COMPETITION.get(id)?.label ?? competitionId;
}

/** Medals and round wins (National Championship, Grand Prix) of every season, newest first. */
export async function getRiderHonours(riderId: string): Promise<RiderSeasonHonours[]> {
  const seasons = await Promise.all(
    SEASON_IDS.map(async (season): Promise<RiderSeasonHonours | null> => {
      const rider = await getSeasonRider(season, riderId);
      if (!rider) return null;
      const finished = await finishedSeason(season);
      const file = finished ? await loadRiderSeasonFile(finished) : null;
      const stats = file
        ? (file.riders[riderId]?.stats ?? [])
        : (await numbersOf(season, riderId, ["tournaments"])).stats;
      const individual = stats.filter((line) => line.kind === "individual");

      const medals = file
        ? (file.riders[riderId]?.medals ?? []).map((medal) => ({
            id: medal.competitionId,
            label: medalLabel(medal.competitionId),
            place: medal.place,
          }))
        : // A running season: only the individual cycles that are already fully ridden.
          individual
            .filter((line) => line.complete && line.place <= 3)
            .map((line) => ({
              id: line.competition,
              // The same label as in a finished season: the cycle of a nation names it.
              label: medalLabel(
                line.competition.startsWith("country-")
                  ? `individual-country-${rider.nation.toLowerCase()}-${line.competition.slice("country-".length)}`
                  : line.competition,
              ),
              place: line.place as 1 | 2 | 3,
            }));

      return {
        seasonId: season,
        seasonLabel: seasonLabel(season),
        finished: Boolean(finished),
        medals: medals.sort((a, b) => a.place - b.place || a.label.localeCompare(b.label)),
        wins: individual
          .filter((line) => line.wins > 0)
          .map((line) => ({
            id: line.competition,
            label: `${COMPETITION.get(line.competition)!.label}: round wins`,
            count: line.wins,
          })),
      };
    }),
  );
  return seasons.filter((season) => season !== null).reverse();
}
