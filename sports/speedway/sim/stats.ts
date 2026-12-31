import { CLUBS } from "@/sports/speedway/data/season";
import type { Fixture } from "@/sports/speedway/data/schema";
import { MATCH_HEATS } from "@/sports/speedway/engine/v1";
import type {
  LeagueTeam,
  RiderTelemetry,
  TeamMatch,
  VenueStats,
} from "@/sports/speedway/types/league";
import { clubsOfMatch, FIXTURE_BY_ID } from "./match-setup";
import { heatsPlayed, scoreOf, toSummary, type MatchLike } from "./match-summary";
import { participantOf } from "./participants";
import { seasonSet } from "../data/current-season";

/** League table and rider statistics, calculated from the stored matches. Pure: no I/O. */

export const isFinished = (match: MatchLike) => heatsPlayed(match) >= MATCH_HEATS;

/** Which fixtures a calculation counts. Default: club leagues only (east-gold, west-gold, ...). */
export type FixtureFilter = (fixture: Fixture) => boolean;

const LEAGUE_IDS = seasonSet(() => CLUBS.map((club) => club.leagueId));
export const isLeagueFixture: FixtureFilter = (fixture) => LEAGUE_IDS.has(fixture.competitionId);

/** Tag of a tournament in `Fixture.competitionId`: tournaments-pairs, tournaments-fours, tournaments-regio. */
export const tournamentsTag = (competition: string) => `tournaments-${competition}`;

/** Exact match on the tag, so tournaments-pairs never mixes with nation-pairs. */
export const isTournamentsFixture =
  (tag: string): FixtureFilter =>
  (fixture) =>
    fixture.competitionId === tag;

const TOURNAMENT_TAGS = new Set(["regio", "pairs", "fours"].map(tournamentsTag));

/** Any of the three tournaments (exact tags), for the club aside. */
export const isAnyTournamentsFixture: FixtureFilter = (fixture) =>
  TOURNAMENT_TAGS.has(fixture.competitionId);

const WIN_POINTS = 2;
const DRAW_POINTS = 1;
const BONUS_POINTS = 1;

type Matches = Record<string, MatchLike>;

export type TeamStats = Pick<
  LeagueTeam,
  | "games"
  | "pointsPlus"
  | "pointsMinus"
  | "bilans"
  | "won"
  | "draw"
  | "lose"
  | "bonus"
  | "points"
  | "home"
  | "away"
  | "matches"
>;

const emptyVenue = (): VenueStats => ({
  games: 0,
  won: 0,
  draw: 0,
  lose: 0,
  pts: 0,
  ptsPlus: 0,
  ptsMinus: 0,
  bilans: 0,
});
export const emptyTeamStats = (): TeamStats => ({
  games: 0,
  pointsPlus: 0,
  pointsMinus: 0,
  bilans: 0,
  won: 0,
  draw: 0,
  lose: 0,
  bonus: 0,
  points: 0,
  home: emptyVenue(),
  away: emptyVenue(),
  matches: [],
});

export function computeTeamStats(
  matches: Matches,
  include: FixtureFilter = isLeagueFixture,
): Map<string, TeamStats> {
  const stats = new Map<string, TeamStats>();
  const of = (id: string) => {
    if (!stats.has(id)) stats.set(id, emptyTeamStats());
    return stats.get(id)!;
  };

  // Two legs of the same pair (match and return match) decide the bonus point.
  const legs = new Map<string, { clubId: string; scored: number }[][]>();

  for (const [fixtureId, match] of Object.entries(matches)) {
    if (!isFinished(match)) continue;
    const fixture = FIXTURE_BY_ID.get(fixtureId);
    if (!fixture || !include(fixture)) continue;
    const { homeId, awayId } = clubsOfMatch({
      fixtureId,
      homeId: match.homeId,
      awayId: match.awayId,
    });
    const score = scoreOf(match);

    const apply = (
      clubId: string,
      venue: "home" | "away",
      own: number,
      opp: number,
      oppId: string,
    ) => {
      const team = of(clubId);
      const v = team[venue];
      const res: TeamMatch["res"] = own > opp ? "W" : own < opp ? "L" : "D";
      const league = res === "W" ? WIN_POINTS : res === "D" ? DRAW_POINTS : 0;

      team.games++;
      team.pointsPlus += own;
      team.pointsMinus += opp;
      team.points += league;
      v.games++;
      v.pts += league;
      v.ptsPlus += own;
      v.ptsMinus += opp;
      if (res === "W") (team.won++, v.won++);
      else if (res === "L") (team.lose++, v.lose++);
      else (team.draw++, v.draw++);

      const opponent = participantOf(fixture.competitionId, oppId);
      team.matches.push({
        round: `R${fixture.matchday}`,
        opp: opponent?.short ?? oppId,
        oppName: opponent?.name ?? oppId,
        res,
        pts: own,
        oppPts: opp,
      });
    };

    apply(homeId, "home", score.home, score.away, awayId);
    apply(awayId, "away", score.away, score.home, homeId);

    const key = [fixture.competitionId, fixture.stage, ...[homeId, awayId].sort()].join("|");
    legs.set(key, [
      ...(legs.get(key) ?? []),
      [
        { clubId: homeId, scored: score.home },
        { clubId: awayId, scored: score.away },
      ],
    ]);
  }

  for (const pair of legs.values()) {
    if (pair.length < 2) continue;
    const total = new Map<string, number>();
    for (const leg of pair)
      for (const side of leg) total.set(side.clubId, (total.get(side.clubId) ?? 0) + side.scored);
    const [a, b] = [...total.entries()];
    if (a && b && a[1] !== b[1]) {
      const winner = of(a[1] > b[1] ? a[0] : b[0]);
      winner.bonus += 1;
      winner.points += BONUS_POINTS;
    }
  }

  for (const team of stats.values()) {
    team.bilans = team.pointsPlus - team.pointsMinus;
    team.home.bilans = team.home.ptsPlus - team.home.ptsMinus;
    team.away.bilans = team.away.ptsPlus - team.away.ptsMinus;
    team.matches.sort((x, y) => Number(x.round.slice(1)) - Number(y.round.slice(1)));
  }
  return stats;
}

export type Acc = {
  matches: Set<string>;
  heats: number;
  points: number;
  bonus: number;
  places: [number, number, number, number];
};
export const newAcc = (): Acc => ({
  matches: new Set(),
  heats: 0,
  points: 0,
  bonus: 0,
  places: [0, 0, 0, 0],
});
const round2 = (n: number) => Math.round(n * 100) / 100;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function telemetry(acc: Acc): RiderTelemetry {
  const total = acc.points + acc.bonus;
  return {
    matches: acc.matches.size,
    heats: acc.heats,
    avgMatch: acc.matches.size ? round2(total / acc.matches.size) : 0,
    avgHeat: acc.heats ? round3(total / acc.heats) : 0,
    bonus: acc.bonus,
    points: acc.points,
    firsts: acc.places[0],
    seconds: acc.places[1],
    thirds: acc.places[2],
    fourths: acc.places[3],
    // Exclusions, defects and tape: the engine does not produce them yet.
    w: 0,
    d: 0,
    t: 0,
  };
}

export const emptyTelemetry = (): RiderTelemetry => telemetry(newAcc());

export type RiderStats = RiderTelemetry & { home: RiderTelemetry; away: RiderTelemetry };

/** Season statistics per rider from every heat played so far (also in matches not yet finished). */
export function computeRiderStats(
  matches: Matches,
  include: FixtureFilter = isLeagueFixture,
): Map<string, RiderStats> {
  const acc = new Map<string, { total: Acc; home: Acc; away: Acc }>();

  for (const [fixtureId, match] of Object.entries(matches)) {
    const fixture = FIXTURE_BY_ID.get(fixtureId);
    if (!fixture || !include(fixture)) continue;
    for (const line of toSummary(match).riders) {
      if (!acc.has(line.id)) acc.set(line.id, { total: newAcc(), home: newAcc(), away: newAcc() });
      const rider = acc.get(line.id)!;
      for (const a of [rider.total, rider[line.side]]) {
        a.matches.add(fixtureId);
        a.heats += line.heats;
        a.points += line.points;
        a.bonus += line.bonus;
        line.places.forEach((count, i) => (a.places[i]! += count));
      }
    }
  }

  return new Map(
    [...acc.entries()].map(([id, a]) => [
      id,
      { ...telemetry(a.total), home: telemetry(a.home), away: telemetry(a.away) },
    ]),
  );
}
