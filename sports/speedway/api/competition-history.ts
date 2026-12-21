import { z } from "zod";

import season1Competitions from "@/sports/speedway/data/history/season-1-competitions.json";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { leagueTeamSchema } from "@/sports/speedway/types/league";

/**
 * History of the non-league competitions of finished seasons (Cup, SuperCup, ...). Read from a file
 * built once by scripts/build-competitions-history.ts, so it does not depend on the season the app
 * runs now. The League history has its own file and API (league-history.ts).
 */

/** League table numbers of a nation (Nation League and Junior): the same as a club league row. */
const leagueStatsSchema = leagueTeamSchema.pick({
  games: true,
  pointsPlus: true,
  pointsMinus: true,
  bilans: true,
  won: true,
  draw: true,
  lose: true,
  bonus: true,
  points: true,
  home: true,
  away: true,
  matches: true,
});

export type HistoryLeagueStats = z.infer<typeof leagueStatsSchema>;

const historySchema = z.object({
  seasonId: z.string(),
  clubs: z.record(
    z.string(),
    z.object({
      name: z.string(),
      subName: z.string(),
      short: z.string(),
      color: z.string(),
      icon: z.string(),
    }),
  ),
  /** Riders by id as they were at the end of the season, for the individual competitions. */
  riders: z
    .record(
      z.string(),
      z.object({
        name: z.string(),
        age: z.number(),
        nation: z.string().nullable(),
        clubId: z.string(),
        club: z.string(),
      }),
    )
    .default({}),
  /** Nations by code, for the nation competitions. */
  nations: z.record(z.string(), z.object({ name: z.string(), color: z.string() })).default({}),
  competitions: z.record(
    z.string(),
    z.object({
      name: z.string(),
      kind: z.string(),
      /** Who the ids of places, rows and pairs are: club ids or nation codes. */
      scope: z.enum(["club", "nation", "rider"]),
      places: z.array(z.object({ place: z.number(), clubId: z.string() })),
      individualTable: z
        .array(
          z.object({
            pos: z.number(),
            riderId: z.string(),
            points: z.number(),
            wins: z.number(),
            perRound: z.array(z.number().nullable()),
            places: z.array(z.number().nullable()),
          }),
        )
        .optional(),
      stages: z
        .array(
          z.object({
            id: z.string(),
            rows: z.array(
              z.object({ clubId: z.string(), position: z.number(), points: z.number() }),
            ),
          }),
        )
        .optional(),
      table: z
        .array(
          z.object({
            pos: z.number(),
            clubId: z.string(),
            /** Nation Games: group of the row (A / B). */
            group: z.string().optional(),
            stats: leagueStatsSchema.optional(),
            games: z.number(),
            won: z.number(),
            draw: z.number(),
            lose: z.number(),
            pointsPlus: z.number(),
            pointsMinus: z.number(),
            bilans: z.number(),
          }),
        )
        .optional(),
      /** Nation League, Junior and Games groups: every match with its nations and score. */
      fixtures: z
        .array(
          z.object({
            id: z.string(),
            matchday: z.number(),
            homeId: z.string(),
            awayId: z.string(),
            homeScore: z.number(),
            awayScore: z.number(),
          }),
        )
        .default([]),
      rounds: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            pairs: z.array(
              z.object({
                id: z.string(),
                first: z.string().nullable(),
                second: z.string().nullable(),
                score: z.object({ first: z.number(), second: z.number() }).nullable(),
                winner: z.string().nullable(),
                /** Cup and SuperCup: the matches of the pair, in the order they were ridden. */
                legs: z
                  .array(
                    z.object({
                      id: z.string(),
                      homeId: z.string(),
                      awayId: z.string(),
                      homeScore: z.number(),
                      awayScore: z.number(),
                    }),
                  )
                  .default([]),
              }),
            ),
          }),
        )
        .optional(),
    }),
  ),
});

type SeasonHistory = z.infer<typeof historySchema>;

/** One file per finished season. */
const FILES: Record<HistorySeasonId, unknown> = { "1": season1Competitions };

const parsed = new Map<HistorySeasonId, SeasonHistory>();
function load(season: HistorySeasonId): SeasonHistory {
  let history = parsed.get(season);
  if (!history) {
    history = historySchema.parse(FILES[season]);
    parsed.set(season, history);
  }
  return history;
}

export type HistoryClub = {
  id: string;
  name: string;
  subName: string;
  short: string;
  color: string;
  icon: string;
};

export type HistoryTableRow = {
  pos: number;
  club: HistoryClub;
  group: string | null;
  /** Only the nation League and Junior tables (Home / Away, bonus). */
  stats: HistoryLeagueStats | null;
  games: number;
  won: number;
  draw: number;
  lost: number;
  pointsPlus: number;
  pointsMinus: number;
  bilans: number;
};

/** One match of a pair (Cup, SuperCup). `id` is the fixture id, the match page takes it with the season. */
export type HistoryLeg = {
  id: string;
  home: HistoryClub;
  away: HistoryClub;
  homeScore: number;
  awayScore: number;
};

export type HistoryPair = {
  id: string;
  first: HistoryClub;
  second: HistoryClub;
  /** Empty when the pair has no saved matches. */
  legs: HistoryLeg[];
  /** Heat points over the legs. */
  score: { first: number; second: number } | null;
  winnerId: string | null;
};

/** One two-sided match of a nation competition: the match page takes the id with the season. */
export type HistoryNationFixture = {
  id: string;
  matchday: number;
  home: HistoryClub;
  away: HistoryClub;
  homeScore: number;
  awayScore: number;
};

export type HistoryRound = { id: string; label: string; pairs: HistoryPair[] };

export type HistoryRider = {
  id: string;
  name: string;
  /** Age at the end of that season. */
  age: number;
  nation: string | null;
  club: HistoryClub;
};

export type HistoryIndividualRow = {
  pos: number;
  rider: HistoryRider;
  points: number;
  wins: number;
  /** Points in every tournament / round, null = not ridden. */
  perRound: (number | null)[];
  /** Place in every tournament / round, null = not ridden. */
  places: (number | null)[];
};

export type HistoryPlace = { place: number; team: HistoryClub };

export type HistoryStage = {
  /** Without the competition prefix: r1-1, r2-3, sf-1, final. */
  id: string;
  rows: { club: HistoryClub; position: number; points: number }[];
};

export type CompetitionHistory = {
  name: string;
  champion: HistoryClub | null;
  /** Final classification, from the 1st place. */
  places: HistoryPlace[];
  /** Empty when the competition has no table (SuperCup). */
  table: HistoryTableRow[];
  /** Empty when the competition has no bracket. */
  rounds: HistoryRound[];
  /** Nation League, Junior and Games (groups): every match, in the order it was ridden. Empty elsewhere. */
  fixtures: HistoryNationFixture[];
  /** Individual cycles and the Grand Prix: the table of riders. Empty elsewhere. */
  individual: HistoryIndividualRow[];
  /** Tournaments: results of every round group, in the order they were ridden. Empty elsewhere. */
  stages: HistoryStage[];
};

/** Competition ids as in the season archive. */
export type HistoryCompetitionId =
  | "cup-cup"
  | "cup-supercup"
  | "nation-league"
  | "nation-junior"
  | "nation-games"
  | "nation-fours"
  | "nation-junior-fours"
  | "nation-pairs"
  | "nation-junior-pairs"
  | "tournaments-pairs"
  | "tournaments-fours"
  | "tournaments-regio-g1"
  | "tournaments-regio-g2"
  | "tournaments-regio-g3"
  | "tournaments-regio-g4"
  | "tournaments-regio-g5"
  | "tournaments-regio-g6"
  | "tournaments-regio-g7"
  | "tournaments-regio-g8"
  | `individual-country-${IndividualCountry}-${"junior" | "open"}`
  | `individual-gp-${"junior" | "open"}`;

export type IndividualCountry = "ark" | "mon" | "cel" | "cos" | "arv" | "riv" | "rot" | "got";

/** Final table, rounds and champion of one competition in a finished season. null = not in that season's file. */
export function getCompetitionHistory(
  season: HistorySeasonId,
  competitionId: HistoryCompetitionId,
): CompetitionHistory | null {
  const history = load(season);
  const competition = history.competitions[competitionId];
  if (!competition) return null;

  const clubOf = (id: string): HistoryClub => {
    if (competition.scope === "nation") {
      const nation = history.nations[id];
      if (!nation) throw new Error(`History ${season}: unknown nation "${id}"`);
      return { id, name: nation.name, subName: "", short: id, color: nation.color, icon: id };
    }
    const club = history.clubs[id];
    if (!club) throw new Error(`History ${season}: unknown club "${id}"`);
    return { id, ...club };
  };

  const riderOf = (id: string): HistoryRider => {
    const rider = history.riders[id];
    if (!rider) throw new Error(`History ${season}: unknown rider "${id}"`);
    const club = history.clubs[rider.clubId];
    if (!club) throw new Error(`History ${season}: unknown club "${rider.clubId}"`);
    return {
      id,
      name: rider.name,
      age: rider.age,
      nation: rider.nation,
      club: { id: rider.clubId, ...club },
    };
  };
  // In an individual competition the ids of places are riders, not clubs.
  const ofClubs = competition.scope !== "rider";

  return {
    name: competition.name,
    champion: ofClubs && competition.places[0] ? clubOf(competition.places[0].clubId) : null,
    places: ofClubs
      ? competition.places.map((p) => ({ place: p.place, team: clubOf(p.clubId) }))
      : [],
    fixtures: competition.fixtures.map((f) => ({
      id: f.id,
      matchday: f.matchday,
      home: clubOf(f.homeId),
      away: clubOf(f.awayId),
      homeScore: f.homeScore,
      awayScore: f.awayScore,
    })),
    individual: (competition.individualTable ?? []).map((row) => ({
      pos: row.pos,
      rider: riderOf(row.riderId),
      points: row.points,
      wins: row.wins,
      perRound: row.perRound,
      places: row.places,
    })),
    table: (competition.table ?? []).map((row) => ({
      pos: row.pos,
      club: clubOf(row.clubId),
      group: row.group ?? null,
      stats: row.stats ?? null,
      games: row.games,
      won: row.won,
      draw: row.draw,
      lost: row.lose,
      pointsPlus: row.pointsPlus,
      pointsMinus: row.pointsMinus,
      bilans: row.bilans,
    })),
    stages: (competition.stages ?? []).map((stage) => ({
      id: stage.id,
      rows: stage.rows.map((row) => ({
        club: clubOf(row.clubId),
        position: row.position,
        points: row.points,
      })),
    })),
    rounds: (competition.rounds ?? []).map((round) => ({
      id: round.id,
      label: round.label,
      pairs: round.pairs.flatMap((pair) =>
        pair.first && pair.second
          ? [
              {
                id: pair.id,
                first: clubOf(pair.first),
                second: clubOf(pair.second),
                score: pair.score,
                winnerId: pair.winner,
                legs: pair.legs.map((leg) => ({
                  id: leg.id,
                  home: clubOf(leg.homeId),
                  away: clubOf(leg.awayId),
                  homeScore: leg.homeScore,
                  awayScore: leg.awayScore,
                })),
              },
            ]
          : [],
      ),
    })),
  };
}

/**
 * Where a Cup or SuperCup match of a finished season is played: competition, round and clubs.
 * null = no such match in that season. Same shape as getHistoryFixture of the league.
 */
export function getHistoryCupFixture(season: HistorySeasonId, fixtureId: string) {
  const history = load(season);
  for (const id of ["cup-cup", "cup-supercup"] as const) {
    for (const round of history.competitions[id]?.rounds ?? []) {
      for (const pair of round.pairs) {
        const leg = pair.legs.find((item) => item.id === fixtureId);
        if (leg) {
          return {
            competitionId: id === "cup-cup" ? "cup" : "cup-supercup",
            matchday: Number(round.id.slice(1)) || 1,
            homeId: leg.homeId,
            awayId: leg.awayId,
          };
        }
      }
    }
  }
  return null;
}

/**
 * Where a Nation League, Junior or Games match of a finished season is played: competition, round and
 * nations. null = no such match in that season. The Games knockout is the one leg of its pair.
 */
export function getHistoryNationFixture(season: HistorySeasonId, fixtureId: string) {
  const history = load(season);
  for (const id of ["nation-league", "nation-junior", "nation-games"] as const) {
    const competition = history.competitions[id];
    const found = competition?.fixtures.find((f) => f.id === fixtureId);
    if (found) {
      return {
        competitionId: id,
        matchday: found.matchday,
        homeId: found.homeId,
        awayId: found.awayId,
      };
    }
    for (const round of competition?.rounds ?? []) {
      for (const pair of round.pairs) {
        const leg = pair.legs.find((item) => item.id === fixtureId);
        if (leg) {
          return {
            competitionId: id,
            matchday: round.id === "knockout" && pair.id.startsWith("semi") ? 4 : 5,
            homeId: leg.homeId,
            awayId: leg.awayId,
          };
        }
      }
    }
  }
  return null;
}
