import {
  CLUBS,
  CUP_DEFINITION,
  CUP_PLAN,
  LEAGUE_FINAL_FIXTURES,
  RIDERS,
  SEASON_FIXTURES,
  SUPERCUP_DEFINITION,
} from "@/sports/speedway/data/season";

import { clubRanges } from "../cup/table-state";
import { rankCupTable } from "../cup/table";
import { resolveCup } from "../cup/resolve";
import { buildSeedRank } from "../cup/seed-rank";
import { resolveSeeded } from "../cup/seeded";
import { resolveLeagueStages } from "../league/resolve";
import { leagueTable } from "../league/table";
import { scoreOf, type MatchLike, type MatchSummary } from "../match-summary";
import { FIXTURE_BY_ID } from "../match-setup";
import { NATION_GAMES_TAG, resolveNationGames } from "../nation-games";
import { compareTable } from "../standings";
import { computeRiderStats, computeTeamStats, emptyTeamStats, isFinished } from "../stats";
import { resolveSuperCupBracket } from "../supercup/bracket";
import { temporaryRanking } from "../supercup/inputs";
import { storedTeamEventSchema, type StoredTeamEvent } from "@/sports/speedway/types/team-event";

import { buildEventCompetitions } from "./events";
import { buildIndividualCompetitions } from "./individual";
import {
  ARCHIVE_VERSION,
  type ArchiveMedal,
  type ArchivePair,
  type ArchivePlace,
  type ArchiveRider,
  type ArchiveRiderStats,
  type ArchiveRound,
  type ArchiveTableRow,
  type CompetitionArchive,
  type SeasonArchive,
} from "./types";

/**
 * Builds the archive of a season from its match summaries. Pure: no I/O, the same input gives the
 * same archive. `matches` = every two-sided match (league, cup, SuperCup, Nation League / Juniors / Games),
 * key = fixture id.
 */

const LEAGUES = ["east-gold", "west-gold", "east-silver", "west-silver"];
const NATION_TABLES = [
  { id: "nation-league", name: "Nation League" },
  { id: "nation-junior", name: "Nation Junior League" },
];
const LEAGUE_NAME = (id: string) =>
  id
    .split("-")
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(" ");

/** Clubs of the match: from the fixture, or from the summary when they came from a draw. */
function sidesOf(fixtureId: string, match: MatchLike) {
  const fixture = FIXTURE_BY_ID.get(fixtureId);
  return {
    home: match.homeId || fixture?.homeId || null,
    away: match.awayId || fixture?.awayId || null,
  };
}

/** Rider stats of the matches that pass `filter`, with the team each rider rode for. */
function riderStatsOf(
  matches: Record<string, MatchLike>,
  filter: (competitionId: string, stage: string) => boolean,
): ArchiveRiderStats[] {
  const stats = computeRiderStats(matches, (f) => filter(f.competitionId, f.stage));
  const teamOf = new Map<string, string>();
  for (const [id, match] of Object.entries(matches)) {
    const fixture = FIXTURE_BY_ID.get(id);
    if (!fixture || !filter(fixture.competitionId, fixture.stage)) continue;
    const sides = sidesOf(id, match);
    for (const line of (match as MatchSummary).riders ?? []) {
      const team = line.side === "home" ? sides.home : sides.away;
      if (team) teamOf.set(line.id, team);
    }
  }
  return [...stats.entries()]
    .map(([riderId, s]) => ({ riderId, teamId: teamOf.get(riderId) ?? null, stats: s }))
    .sort((a, b) => b.stats.points - a.stats.points || a.riderId.localeCompare(b.riderId));
}

const toTable = (rows: { teamId: string; stats: ArchiveTableRow["stats"] }[]): ArchiveTableRow[] =>
  rows.map((row, i) => ({ pos: i + 1, ...row }));

function leagueArchive(leagueId: string, matches: Record<string, MatchLike>): CompetitionArchive {
  const stages = resolveLeagueStages(matches);
  const complete = [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES]
    .filter((f) => f.competitionId === leagueId)
    .every((f) => matches[f.id] && isFinished(matches[f.id]!));
  const rows = leagueTable(leagueId, matches, { stages }).flatMap((group) => group.rows);
  const table = rows.map((row) => ({ pos: row.pos, teamId: row.club.id, stats: row.stats }));
  return {
    id: leagueId,
    name: LEAGUE_NAME(leagueId),
    kind: "league",
    scope: "club",
    complete,
    places: complete ? table.map((row) => ({ place: row.pos, teamId: row.teamId })) : [],
    table,
    riderStats: riderStatsOf(matches, (competition) => competition === leagueId),
  };
}

function cupArchive(matches: Record<string, MatchLike>): CompetitionArchive {
  const seeded = resolveSeeded(CUP_DEFINITION, SEASON_FIXTURES, matches, CLUBS);
  const state = resolveCup({
    def: CUP_DEFINITION,
    plan: CUP_PLAN,
    clubs: CLUBS,
    seeded,
    scoreOf: (id) => {
      const match = matches[id];
      return match && isFinished(match) ? scoreOf(match) : null;
    },
    seedRank: buildSeedRank(CUP_DEFINITION, SEASON_FIXTURES, matches, CLUBS),
  });
  const stats = computeTeamStats(matches, (f) => f.competitionId === CUP_DEFINITION.id);
  const seededIds = seeded.status === "ready" ? seeded.clubs.map((club) => club.clubId) : [];
  const ranges = clubRanges(state, CUP_PLAN, seededIds);
  const ranked = rankCupTable(
    CLUBS.filter((club) => CUP_DEFINITION.leagues.includes(club.leagueId)).map((club) => {
      const s = stats.get(club.id) ?? emptyTeamStats();
      return {
        clubId: club.id,
        range: ranges.get(club.id) ?? null,
        games: s.games,
        won: s.won,
        draw: s.draw,
        lost: s.lose,
        pointsPlus: s.pointsPlus,
        pointsMinus: s.pointsMinus,
      };
    }),
  );

  const rounds: ArchiveRound[] = state.rounds.map(({ round, groups }) => ({
    id: round.id,
    label: round.label ?? round.id,
    pairs: groups.flatMap((group) =>
      group.status === "ready"
        ? group.pairs.map((pair): ArchivePair => ({
            id: `${group.plan.id}-${pair.number}`,
            first: pair.first,
            second: pair.second,
            score: pair.result.winner ? pair.result.totals : null,
            winner: pair.result.winner,
          }))
        : [],
    ),
  }));

  const complete = ranked.length > 0 && ranked.every((row) => row.decided);
  return {
    id: CUP_DEFINITION.id,
    name: "Cup",
    kind: "cup",
    scope: "club",
    complete,
    // Places are final one by one, so a started cup keeps the places it already has.
    places: ranked
      .filter((row) => row.decided && row.place !== null)
      .map((row) => ({ place: row.place!, teamId: row.clubId })),
    table: ranked.map((row) => ({
      pos: row.place ?? 0,
      teamId: row.clubId,
      stats: { ...(stats.get(row.clubId) ?? emptyTeamStats()) },
    })),
    rounds,
    riderStats: riderStatsOf(matches, (competition) => competition === CUP_DEFINITION.id),
  };
}

function superCupArchive(matches: Record<string, MatchLike>): CompetitionArchive {
  // The field is not stored: the pairs of a started bracket keep their clubs (see resolveSuperCupBracket).
  const bracket = resolveSuperCupBracket({
    definition: SUPERCUP_DEFINITION,
    field: null,
    ranking: temporaryRanking(matches),
    matches,
  });
  const rounds: ArchiveRound[] = bracket.rounds.map((round) => ({
    id: round.id,
    label: round.label,
    pairs: round.pairs.map((pair) => ({
      id: `${round.id}-${pair.number}`,
      first: pair.first,
      second: pair.second,
      score: pair.result?.winner ? pair.result.totals : null,
      winner: pair.result?.winner ?? null,
    })),
  }));

  const last = rounds.at(-1)?.pairs[0];
  const semis = rounds.at(-2)?.pairs ?? [];
  const complete = Boolean(last?.winner);
  const places: ArchivePlace[] = [];
  if (last?.winner) {
    places.push({ place: 1, teamId: last.winner });
    places.push({ place: 2, teamId: (last.winner === last.first ? last.second : last.first)! });
    // No third-place match: every beaten semi-finalist shares place 3.
    for (const pair of semis) {
      const loser = pair.winner === pair.first ? pair.second : pair.first;
      if (pair.winner && loser) places.push({ place: 3, teamId: loser });
    }
  }
  return {
    id: SUPERCUP_DEFINITION.id,
    name: "SuperCup",
    kind: "supercup",
    scope: "club",
    complete,
    places,
    rounds,
    riderStats: riderStatsOf(matches, (competition) => competition === SUPERCUP_DEFINITION.id),
  };
}

function nationTableArchive(
  tag: string,
  name: string,
  matches: Record<string, MatchLike>,
): CompetitionArchive {
  const fixtures = [...FIXTURE_BY_ID.values()].filter((f) => f.competitionId === tag);
  const complete =
    fixtures.length > 0 && fixtures.every((f) => matches[f.id] && isFinished(matches[f.id]!));
  const stats = computeTeamStats(matches, (f) => f.competitionId === tag);
  const codes = new Set(fixtures.flatMap((f) => [f.homeId, f.awayId]).filter(Boolean));
  const table = toTable(
    [...codes]
      .map((teamId) => ({ teamId, stats: stats.get(teamId) ?? emptyTeamStats() }))
      .sort((a, b) => compareTable(a.stats, b.stats) || a.teamId.localeCompare(b.teamId)),
  );
  return {
    id: tag,
    name,
    kind: "nation-table",
    scope: "nation",
    complete,
    places: complete ? table.map((row) => ({ place: row.pos, teamId: row.teamId })) : [],
    table,
    riderStats: riderStatsOf(matches, (competition) => competition === tag),
  };
}

function nationGamesArchive(matches: Record<string, MatchLike>): CompetitionArchive {
  const state = resolveNationGames(matches);
  const outcome = (id: string) => {
    const pair = state.participants.get(id);
    const match = matches[id];
    if (!pair || !match || !isFinished(match)) return null;
    const score = scoreOf(match);
    const homeWins = score.home >= score.away; // a draw: the home side goes on (same rule as the app)
    return {
      pair,
      score,
      winner: homeWins ? pair.homeId : pair.awayId,
      loser: homeWins ? pair.awayId : pair.homeId,
    };
  };
  const knockout = ["semi-1", "semi-2", "third", "final"].map((suffix) => ({
    id: `${NATION_GAMES_TAG}-${suffix}`,
    suffix,
  }));
  const pairs = knockout.map(({ id, suffix }): ArchivePair => {
    const result = outcome(id);
    const pair = state.participants.get(id);
    return {
      id: suffix,
      first: pair?.homeId ?? null,
      second: pair?.awayId ?? null,
      score: result ? { first: result.score.home, second: result.score.away } : null,
      winner: result?.winner ?? null,
    };
  });
  const final = outcome(`${NATION_GAMES_TAG}-final`);
  const third = outcome(`${NATION_GAMES_TAG}-third`);
  const places: ArchivePlace[] = [];
  if (final) places.push({ place: 1, teamId: final.winner }, { place: 2, teamId: final.loser });
  if (third) places.push({ place: 3, teamId: third.winner }, { place: 4, teamId: third.loser });

  const groups = (["A", "B"] as const).flatMap((group) =>
    state.tables[group].map((row) => ({ teamId: row.code, stats: row, group })),
  );
  return {
    id: NATION_GAMES_TAG,
    name: "Nation Games",
    kind: "nation-games",
    scope: "nation",
    complete: Boolean(final && third),
    places,
    table: groups.map((row, i) => ({
      pos: i + 1,
      teamId: `${row.group}:${row.teamId}`,
      stats: row.stats,
    })),
    rounds: [{ id: "knockout", label: "Knockout", pairs }],
    riderStats: riderStatsOf(matches, (competition) => competition === NATION_GAMES_TAG),
  };
}

/** Medals for places 1-3. A team medal goes to every rider who rode at least once for the team. */
function medalsOf(
  competition: CompetitionArchive,
  matches: Record<string, MatchLike>,
  filter: (competitionId: string) => boolean,
): ArchiveMedal[] {
  const ridersOf = new Map<string, Set<string>>();
  for (const [id, match] of Object.entries(matches)) {
    const fixture = FIXTURE_BY_ID.get(id);
    if (!fixture || !filter(fixture.competitionId)) continue;
    const sides = sidesOf(id, match);
    for (const line of (match as MatchSummary).riders ?? []) {
      const team = line.side === "home" ? sides.home : sides.away;
      if (!team) continue;
      if (!ridersOf.has(team)) ridersOf.set(team, new Set());
      ridersOf.get(team)!.add(line.id);
    }
  }
  return competition.places
    .filter((p) => p.place <= 3)
    .map((p) => ({
      competitionId: competition.id,
      place: p.place as 1 | 2 | 3,
      teamId: p.teamId,
      riderIds: [...(ridersOf.get(p.teamId) ?? [])].sort(),
    }));
}

/** Competitions the archive does not cover (none now). Kept so a new competition is not forgotten silently. */
const NOT_COVERED: string[] = [];

/**
 * `records` = the rows that are not two-sided matches (`event-*`, `individual-*`), by row id, data as stored.
 * Rows that do not parse are ignored, so a damaged record shows up as an unfinished competition.
 */
export function buildSeasonArchive(input: {
  seasonId: string;
  matches: Record<string, MatchLike>;
  records?: Record<string, unknown>;
}): SeasonArchive {
  const { matches } = input;
  const records = input.records ?? {};
  const matchBased = [
    ...LEAGUES.map((id) => leagueArchive(id, matches)),
    cupArchive(matches),
    superCupArchive(matches),
    ...NATION_TABLES.map((n) => nationTableArchive(n.id, n.name, matches)),
    nationGamesArchive(matches),
  ];

  const events = new Map<string, StoredTeamEvent>();
  for (const [id, data] of Object.entries(records)) {
    if (!id.startsWith("event-")) continue;
    const parsed = storedTeamEventSchema.safeParse(data);
    if (parsed.success) events.set(id.slice("event-".length), parsed.data);
  }
  const orderOf = (id: string) => {
    const c = matchBased.find((item) => item.id === id);
    return c?.complete ? (c.table ?? []).map((row) => row.teamId) : null;
  };
  const extra = [
    ...buildEventCompetitions({
      events,
      matches,
      nationLeagueOrder: {
        "nation-league": orderOf("nation-league"),
        "nation-junior": orderOf("nation-junior"),
      },
    }),
    ...buildIndividualCompetitions({ records }),
  ];

  const competitions = [...matchBased, ...extra.map((item) => item.competition)];
  const medals = [
    ...matchBased.flatMap((c) => medalsOf(c, matches, (competitionId) => competitionId === c.id)),
    ...extra.flatMap((item) => item.medals),
  ];
  const riders: ArchiveRider[] = RIDERS.map((rider) => ({
    id: rider.id,
    name: `${rider.firstName} ${rider.lastName}`,
    age: rider.age,
    nation: rider.nation ?? null,
    clubId: rider.clubId,
    club: rider.club,
  }));
  return {
    v: ARCHIVE_VERSION,
    seasonId: input.seasonId,
    competitions,
    notCovered: NOT_COVERED,
    medals,
    riders,
  };
}
