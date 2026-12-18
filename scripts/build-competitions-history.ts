import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import { clubSchema } from "../sports/speedway/data/schema";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";

/**
 * Builds the history of the non-league competitions of a finished season (Cup, SuperCup, ...)
 * from the season archive, without a database. The app reads the result in
 * api/competition-history.ts.
 *
 * pnpm dlx tsx scripts/build-competitions-history.ts [--season season-1]
 *   reads  backups/<season>/archive.json, data/<season>/clubs.json
 *   writes sports/speedway/data/history/<season>-competitions.json
 *
 * INCLUDED lists the archive competition ids that are copied. Every next step of the History work
 * (Nation, Tournaments, Individual) adds its ids here.
 */

const INCLUDED = ["cup-cup", "cup-supercup"];

const seasonArg = process.argv.indexOf("--season");
const SEASON = (seasonArg >= 0 ? process.argv[seasonArg + 1] : "season-1") as SeasonId;
const files = SEASON_FILES[SEASON];
if (!files) throw new Error(`Unknown season "${SEASON}"`);

const clubs = z.array(clubSchema).parse(files.clubs);
const archive = JSON.parse(readFileSync(`backups/${SEASON}/archive.json`, "utf8")) as SeasonArchive;

const usedClubs = new Set<string>();
const use = (id: string | null) => {
  if (id) usedClubs.add(id);
  return id;
};

const competitions: Record<string, unknown> = {};

for (const id of INCLUDED) {
  const competition = archive.competitions.find((c) => c.id === id);
  if (!competition) throw new Error(`${id}: not in the archive of ${SEASON}`);
  if (!competition.complete) throw new Error(`${id}: not finished, the season is not complete`);

  competitions[id] = {
    name: competition.name,
    kind: competition.kind,
    places: competition.places.map((p) => ({ place: p.place, clubId: use(p.teamId) })),
    table: competition.table?.map((row) => ({
      pos: row.pos,
      clubId: use(row.teamId),
      games: row.stats.games,
      won: row.stats.won,
      draw: row.stats.draw,
      lose: row.stats.lose,
      pointsPlus: row.stats.pointsPlus,
      pointsMinus: row.stats.pointsMinus,
      bilans: row.stats.bilans,
    })),
    rounds: competition.rounds?.map((round) => ({
      id: round.id,
      label: round.label,
      pairs: round.pairs.map((pair) => ({
        id: pair.id,
        first: use(pair.first),
        second: use(pair.second),
        score: pair.score,
        winner: pair.winner,
      })),
    })),
  };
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
for (const id of usedClubs) {
  if (!clubInfo[id]) throw new Error(`Club "${id}" is not in data/${SEASON}/clubs.json`);
}

const out = `sports/speedway/data/history/${SEASON}-competitions.json`;
mkdirSync("sports/speedway/data/history", { recursive: true });
writeFileSync(out, JSON.stringify({ seasonId: SEASON, clubs: clubInfo, competitions }));

for (const id of INCLUDED) {
  const value = competitions[id] as {
    places: { clubId: string }[];
    table?: unknown[];
    rounds?: unknown[];
  };
  console.log(
    `${id.padEnd(14)} champion ${value.places[0]?.clubId}  table ${value.table?.length ?? 0}  rounds ${value.rounds?.length ?? 0}`,
  );
}
console.log(`Saved ${out}`);
