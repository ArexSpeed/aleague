import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import {
  CLUBS,
  CUP_DEFINITION,
  CUP_PLAN,
  LEAGUE_FINAL_FIXTURES,
  NATION_GAMES_FIXTURES,
  SEASON_FIXTURES,
  SUPERCUP_DEFINITION,
} from "../sports/speedway/data/season";
import { getTemporaryClubRanking } from "../sports/speedway/sim/club-ranking";
import { resolveCup } from "../sports/speedway/sim/cup/resolve";
import { buildSeedRank } from "../sports/speedway/sim/cup/seed-rank";
import { resolveSeeded } from "../sports/speedway/sim/cup/seeded";
import { resolveLeagueStages } from "../sports/speedway/sim/league/resolve";
import { leagueTable } from "../sports/speedway/sim/league/table";
import {
  scoreOf,
  summarizeMatch,
  type MatchLike,
  type MatchSummary,
} from "../sports/speedway/sim/match-summary";
import { resolveNationGames } from "../sports/speedway/sim/nation-games";
import type { StoredMatch } from "../sports/speedway/sim/results-store";
import { standingsAsOfRound } from "../sports/speedway/sim/standings";
import { computeRiderStats, computeTeamStats, isFinished } from "../sports/speedway/sim/stats";
import { resolveSuperCupBracket } from "../sports/speedway/sim/supercup/bracket";
import { temporaryRanking } from "../sports/speedway/sim/supercup/inputs";

/**
 * Tables and statistics must be the same whether they are calculated from whole matches or from
 * their summaries. Uses the season 1 backup (backups/season-1/matches.json), also in partial states
 * (missing matches, matches stopped half way), because that is what a season in progress looks like.
 * Optional: pass a file with a dump made by the code before the summaries to compare with it too.
 * Run: pnpm dlx tsx scripts/check-summary.ts [golden.json]
 */

const LEAGUES = ["east-gold", "west-gold", "east-silver", "west-silver"];
const COMPETITIONS = [
  ...new Set(
    [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES, ...NATION_GAMES_FIXTURES].map(
      (f) => f.competitionId,
    ),
  ),
].sort();

function dump(matches: Record<string, MatchLike>): string {
  const stats: Record<string, unknown> = {
    teamDefault: computeTeamStats(matches),
    riderDefault: computeRiderStats(matches),
  };
  for (const id of COMPETITIONS) {
    stats[`team:${id}`] = computeTeamStats(matches, (f) => f.competitionId === id);
    stats[`rider:${id}`] = computeRiderStats(matches, (f) => f.competitionId === id);
  }

  const seeded = resolveSeeded(CUP_DEFINITION, SEASON_FIXTURES, matches, CLUBS);
  const seedRank = buildSeedRank(CUP_DEFINITION, SEASON_FIXTURES, matches, CLUBS);
  const ranking = temporaryRanking(matches);

  const result = {
    matchCount: Object.keys(matches).length,
    stats,
    leagueTables: LEAGUES.map((id) => leagueTable(id, matches)),
    stages: resolveLeagueStages(matches),
    asOf: LEAGUES.flatMap((leagueId) =>
      [1, 5, 10, 14, 22].map((day) =>
        standingsAsOfRound(leagueId, "regular", day, SEASON_FIXTURES, matches, CLUBS),
      ),
    ),
    seeded,
    seedRankOfClubs: CLUBS.map((c) => [c.id, seedRank(c.id)]),
    cup: resolveCup({
      def: CUP_DEFINITION,
      plan: CUP_PLAN,
      clubs: CLUBS,
      seeded,
      scoreOf: (id) => {
        const match = matches[id];
        return match && isFinished(match) ? scoreOf(match) : null;
      },
      seedRank,
    }),
    nationGames: resolveNationGames(matches),
    clubRanking: getTemporaryClubRanking({ matches }),
    ranking,
    bracket: resolveSuperCupBracket({
      definition: SUPERCUP_DEFINITION,
      field: ranking.slice(0, SUPERCUP_DEFINITION.size),
      ranking,
      matches,
    }),
  };

  return JSON.stringify(result, (_key, value) => {
    if (value instanceof Map) return { __map: [...value.entries()] };
    if (value instanceof Set) return { __set: [...value.values()] };
    return value;
  });
}

const rows = JSON.parse(readFileSync("backups/season-1/matches.json", "utf8")) as {
  fixture_id: string;
  data: StoredMatch | null;
}[];

/** The same rows that readSummaries reads (not individual, squad and event records). */
const full: Record<string, StoredMatch> = {};
for (const { fixture_id: id, data } of rows) {
  if (!data) continue;
  if (id.startsWith("individual-") || id.startsWith("squad-") || id.startsWith("event-")) continue;
  full[id] = data;
}
assert.ok(Object.keys(full).length > 0, "no matches in the backup");
for (const [id, match] of Object.entries(full)) assert.equal(match.fixtureId, id, id);

// The backfill script compares what the database returns with a fresh summary.
for (const [id, match] of Object.entries(full)) {
  const summary = summarizeMatch(match);
  assert.ok(
    isDeepStrictEqual(JSON.parse(JSON.stringify(summary)), summary),
    `${id}: jsonb round trip`,
  );
}

/** What the database gives back: the summary went through jsonb (undefined fields are gone). */
const toSummaries = (matches: Record<string, StoredMatch>): Record<string, MatchSummary> =>
  Object.fromEntries(
    Object.entries(matches).map(([id, m]) => [id, JSON.parse(JSON.stringify(summarizeMatch(m)))]),
  );

function sameFor(name: string, matches: Record<string, StoredMatch>) {
  const summaries = toSummaries(matches);
  const fromFull = dump(matches);
  assert.equal(
    dump(summaries),
    fromFull,
    `${name}: summaries give other tables than whole matches`,
  );

  // Some areas switch to summaries before the others: a mix must give the same too.
  const mixed: Record<string, MatchLike> = {};
  Object.keys(matches).forEach((id, i) => (mixed[id] = i % 2 ? summaries[id]! : matches[id]!));
  assert.equal(dump(mixed), fromFull, `${name}: a mix of matches and summaries differs`);
  console.log(`ok  ${name} (${Object.keys(matches).length} matches)`);
  return fromFull;
}

const complete = sameFor("whole season", full);

// A season in progress: some matches missing, some stopped after 7 heats.
const ids = Object.keys(full).sort();
const missing = Object.fromEntries(ids.filter((_, i) => i % 7 !== 3).map((id) => [id, full[id]!]));
sameFor("every 7th match missing", missing);

const halfway = Object.fromEntries(
  ids.map((id, i) => [
    id,
    i % 5 === 0 ? { ...full[id]!, heats: full[id]!.heats.slice(0, 7) } : full[id]!,
  ]),
);
sameFor("every 5th match stopped after 7 heats", halfway);

const firstRounds = Object.fromEntries(
  ids
    .filter((id) => !id.includes("-final-"))
    .slice(0, Math.floor(ids.length / 3))
    .map((id) => [id, full[id]!]),
);
sameFor("first third of the season", firstRounds);
sameFor("nothing played yet", {});

// Optional: the dump made by the code before the summaries.
const golden = process.argv[2];
if (golden) {
  assert.equal(complete, readFileSync(golden, "utf8"), "differs from the dump of the old code");
  console.log(`ok  same as the old code (${golden})`);
}

const bytes = (value: unknown) => JSON.stringify(value).length;
const fullBytes = Object.values(full).reduce((sum, m) => sum + bytes(m), 0);
const summaryBytes = Object.values(toSummaries(full)).reduce((sum, s) => sum + bytes(s), 0);
const count = Object.keys(full).length;
console.log(
  `size: ${(fullBytes / 1e6).toFixed(1)} MB whole matches (${Math.round(fullBytes / count / 1000)} KB each)` +
    ` -> ${(summaryBytes / 1e6).toFixed(2)} MB summaries (${(summaryBytes / count / 1000).toFixed(1)} KB each),` +
    ` ${(fullBytes / summaryBytes).toFixed(0)}x smaller`,
);
