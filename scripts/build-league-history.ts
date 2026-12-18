import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

import { MATCH_HEATS } from "../sports/speedway/engine/v1";
import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import { clubSchema, fixtureSchema, leagueSeasonSchema } from "../sports/speedway/data/schema";
import { scoreOf, summarizeMatch } from "../sports/speedway/sim/match-summary";
import type { StoredMatch } from "../sports/speedway/sim/results-store";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";

/**
 * Builds the league history of a finished season (tables + every match with its score) from the
 * backup files, without a database. The app reads the result in api/league-history.ts.
 *
 * pnpm dlx tsx scripts/build-league-history.ts [--season season-1]
 *   reads  backups/<season>/archive.json, backups/<season>/matches.json, data/<season>/*.json
 *   writes sports/speedway/data/history/<season>-league.json
 *
 * It does not use data/season.ts (that one is the CURRENT season), so it gives the same result
 * whichever season the app runs now.
 */

const seasonArg = process.argv.indexOf("--season");
const SEASON = (seasonArg >= 0 ? process.argv[seasonArg + 1] : "season-1") as SeasonId;
const files = SEASON_FILES[SEASON];
if (!files) throw new Error(`Unknown season "${SEASON}"`);

const clubs = z.array(clubSchema).parse(files.clubs);
const regularFixtures = z.array(fixtureSchema).parse(files.fixtures);
const season = leagueSeasonSchema.parse(files.competitions);
const archive = JSON.parse(readFileSync(`backups/${SEASON}/archive.json`, "utf8")) as SeasonArchive;
const rows = JSON.parse(readFileSync(`backups/${SEASON}/matches.json`, "utf8")) as {
  fixture_id: string;
  data: StoredMatch | null;
}[];

const GROUP_TITLES: Record<string, string> = {
  champions: "Championship",
  promotion: "Promotion",
  relegation: "Relegation",
};
const levelOf = (id: string) => season.competitions.find((c) => c.id === id)?.level ?? 0;

/** Same rule as zoneOf in sim/league/table.ts, on this season's `movement`. */
function zoneOf(leagueId: string, pos: number) {
  const move = season.movement.find(
    (m) => m.from === leagueId && pos >= m.ranks[0] && pos <= m.ranks[1],
  );
  if (!move) return "none" as const;
  return levelOf(move.to) < levelOf(leagueId) ? ("promotion" as const) : ("relegation" as const);
}

/** Score of a finished match, null when the match was not played to the end. */
const stored = new Map(rows.filter((r) => r.data).map((r) => [r.fixture_id, r.data!]));
function resultOf(fixtureId: string) {
  const match = stored.get(fixtureId);
  if (!match) return null;
  const summary = summarizeMatch(match);
  return summary.heats >= MATCH_HEATS ? scoreOf(summary) : null;
}

const leagues: Record<string, unknown> = {};
const usedClubs = new Set<string>();

for (const league of season.competitions) {
  const competition = archive.competitions.find((c) => c.id === league.id && c.kind === "league");
  if (!competition?.complete || !competition.table) {
    throw new Error(`${league.id}: the archive of ${SEASON} has no finished table`);
  }

  // Final groups split the table into consecutive places (1-6, 7-12); no split = one table.
  const split = league.stages.find((s) => s.type === "split");
  const sizes = split
    ? split.groups.map((g) => g.take.reduce((sum, t) => sum + t.ranks[1] - t.ranks[0] + 1, 0))
    : [competition.table.length];
  const ids = split ? split.groups.map((g) => g.id) : ["main"];
  let from = 0;
  const tables = ids.map((id, i) => {
    const part = competition.table!.slice(from, from + sizes[i]!);
    from += sizes[i]!;
    return {
      id,
      title: split ? (GROUP_TITLES[id] ?? id) : null,
      rows: part.map((row) => {
        usedClubs.add(row.teamId);
        // The match list of a team is not shown in the history table: keeps the file small.
        return {
          pos: row.pos,
          clubId: row.teamId,
          zone: zoneOf(league.id, row.pos),
          stats: { ...row.stats, matches: [] },
        };
      }),
    };
  });
  if (from !== competition.table.length) {
    throw new Error(
      `${league.id}: group sizes (${from}) differ from the table (${competition.table.length})`,
    );
  }

  const regular = regularFixtures
    .filter((f) => f.competitionId === league.id)
    .map((f) => ({ id: f.id, matchday: f.matchday, homeId: f.homeId, awayId: f.awayId }));
  // Final stage fixtures have no clubs in the season files: the match keeps the clubs it was created with.
  const finals = rows
    .filter((r) => r.data && r.fixture_id.startsWith(`${league.id}-final-`))
    .map((r) => ({
      id: r.fixture_id,
      matchday: Number(r.fixture_id.split("-").at(-2)),
      homeId: r.data!.homeId ?? "",
      awayId: r.data!.awayId ?? "",
    }));

  const fixtures = [...regular, ...finals]
    .sort((a, b) => a.matchday - b.matchday || a.id.localeCompare(b.id))
    .map((f) => {
      const score = resultOf(f.id);
      if (!f.homeId || !f.awayId) throw new Error(`${f.id}: unknown clubs`);
      if (!score) throw new Error(`${f.id}: not finished, the season is not complete`);
      usedClubs.add(f.homeId);
      usedClubs.add(f.awayId);
      return { ...f, homeScore: score.home, awayScore: score.away };
    });

  leagues[league.id] = { tables, fixtures };
}

const clubInfo = Object.fromEntries(
  clubs
    .filter((club) => usedClubs.has(club.id))
    .map((club) => [
      club.id,
      {
        name: club.name,
        subName: club.subName,
        short: club.short,
        color: club.color,
        icon: club.icon,
      },
    ]),
);

const out = `sports/speedway/data/history/${SEASON}-league.json`;
mkdirSync("sports/speedway/data/history", { recursive: true });
writeFileSync(out, JSON.stringify({ seasonId: SEASON, clubs: clubInfo, leagues }));

for (const [id, value] of Object.entries(leagues)) {
  const { tables, fixtures } = value as {
    tables: { rows: { clubId: string }[] }[];
    fixtures: unknown[];
  };
  console.log(
    `${id.padEnd(12)} champion ${tables[0]!.rows[0]!.clubId}  matches ${fixtures.length}`,
  );
}
console.log(`Saved ${out}`);
