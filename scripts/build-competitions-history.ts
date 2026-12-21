import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import { clubSchema, nationSchema, riderSchema } from "../sports/speedway/data/schema";
import { matchScore } from "../sports/speedway/engine/v1";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import type { StoredMatch } from "../sports/speedway/sim/results-store";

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

const INCLUDED = [
  "cup-cup",
  "cup-supercup",
  "nation-league",
  "nation-junior",
  "nation-games",
  "nation-fours",
  "nation-junior-fours",
  "nation-pairs",
  "nation-junior-pairs",
  "tournaments-pairs",
  "tournaments-fours",
  ...Array.from({ length: 8 }, (_, i) => `tournaments-regio-g${i + 1}`),
  // Individual: the 8 national cycles and the Grand Prix, each for Junior and Open.
  ...["ark", "mon", "cel", "cos", "arv", "riv", "rot", "got"].flatMap((country) =>
    ["junior", "open"].map((division) => `individual-country-${country}-${division}`),
  ),
  "individual-gp-junior",
  "individual-gp-open",
];

const seasonArg = process.argv.indexOf("--season");
const SEASON = (seasonArg >= 0 ? process.argv[seasonArg + 1] : "season-1") as SeasonId;
const files = SEASON_FILES[SEASON];
if (!files) throw new Error(`Unknown season "${SEASON}"`);

const clubs = z.array(clubSchema).parse(files.clubs);
const nations = z.array(nationSchema).parse(files.nations);
const archive = JSON.parse(readFileSync(`backups/${SEASON}/archive.json`, "utf8")) as SeasonArchive;

// A place, row or pair holds a club id in club competitions and a nation code in nation ones.
const usedClubs = new Set<string>();
const usedNations = new Set<string>();
const usedRiders = new Set<string>();
let usedSet = usedClubs;
const track = (id: string | null) => {
  if (id) usedSet.add(id);
  return id;
};

const competitions: Record<string, unknown> = {};

// Matches of the season (backups/<season>/matches.json), by fixture id: the legs of the cup pairs.
const matchRows = JSON.parse(readFileSync(`backups/${SEASON}/matches.json`, "utf8")) as {
  fixture_id: string;
  data: StoredMatch | null;
}[];
const warnings: string[] = [];
const storedById = new Map(matchRows.map((row) => [row.fixture_id, row.data]));

const clubByRef = new Map(
  clubs.flatMap((club): [string, (typeof clubs)[number]][] => [
    [club.id, club],
    [club.short, club],
  ]),
);
const clubOfRider = new Map(
  z
    .array(riderSchema)
    .parse(files.riders)
    .map((rider) => [rider.id, clubByRef.get(rider.clubId)?.id] as const),
);

/** Club that rode a side of a saved match: the club of its squad (the saved club id is not always right). */
function clubOfSquad(fixtureId: string, riderIds: string[]): string {
  const count = new Map<string, number>();
  for (const riderId of riderIds) {
    const club = clubOfRider.get(riderId);
    if (club) count.set(club, (count.get(club) ?? 0) + 1);
  }
  const best = [...count].sort((x, y) => y[1] - x[1])[0];
  if (!best) throw new Error(`${fixtureId}: no club found for the squad`);
  return best[0];
}

/**
 * Legs of a Cup / SuperCup pair with their clubs and score. The fixture id of a leg is
 * cup-<round>-<pair>-<leg> in the Cup and cup-supercup-<pair>-<leg> in the SuperCup.
 * Stops when a leg is missing and checks that the legs add up to the score of the pair.
 * Clubs come from the squads that rode, and a difference to the saved club ids or to the
 * archive pair is printed as a warning (the match page shows the squads).
 */
function legsOf(
  competitionId: string,
  round: { id: string },
  pair: {
    id: string;
    first: string | null;
    second: string | null;
    score: { first: number; second: number } | null;
  },
) {
  const prefix = competitionId === "cup-supercup" ? "cup-supercup" : `cup-${round.id}`;
  const legs: {
    id: string;
    homeId: string;
    awayId: string;
    homeScore: number;
    awayScore: number;
  }[] = [];
  for (let leg = 1; ; leg++) {
    const id = `${prefix}-${pair.id}-${leg}`;
    const stored = storedById.get(id);
    if (!stored) break;
    const homeId = clubOfSquad(id, stored.squads.home);
    const awayId = clubOfSquad(id, stored.squads.away);
    if (homeId !== stored.homeId || awayId !== stored.awayId) {
      warnings.push(
        `${id}: saved clubs ${stored.homeId}-${stored.awayId}, squads ${homeId}-${awayId}`,
      );
    }
    const score = matchScore(stored.heats);
    legs.push({
      id,
      homeId: track(homeId)!,
      awayId: track(awayId)!,
      homeScore: score.home,
      awayScore: score.away,
    });
  }
  if (!pair.first || !pair.second) return legs;
  if (legs.length === 0) throw new Error(`${competitionId} ${pair.id}: no legs in matches.json`);
  const total = (club: string) =>
    legs.reduce(
      (sum, leg) =>
        sum + (leg.homeId === club ? leg.homeScore : leg.awayId === club ? leg.awayScore : 0),
      0,
    );
  const clubsOfLegs = new Set(legs.flatMap((leg) => [leg.homeId, leg.awayId]));
  if (!clubsOfLegs.has(pair.first) || !clubsOfLegs.has(pair.second)) {
    warnings.push(
      `${competitionId} ${pair.id}: archive pair ${pair.first}-${pair.second}, legs ${[...clubsOfLegs].join("-")}`,
    );
  }
  const legTotals = [...clubsOfLegs].map(total).sort((x, y) => x - y);
  const pairTotals = pair.score ? [pair.score.first, pair.score.second].sort((x, y) => x - y) : [];
  if (pair.score && legTotals.join() !== pairTotals.join()) {
    throw new Error(`${competitionId} ${pair.id}: legs do not add up to the score of the pair`);
  }
  return legs;
}

for (const id of INCLUDED) {
  const competition = archive.competitions.find((c) => c.id === id);
  if (!competition) throw new Error(`${id}: not in the archive of ${SEASON}`);
  if (!competition.complete) throw new Error(`${id}: not finished, the season is not complete`);

  usedSet =
    competition.scope === "nation"
      ? usedNations
      : competition.scope === "rider"
        ? usedRiders
        : usedClubs;
  // Nation Games rows are "A:ROT" (group and code): the code is the team, the group is its own field.
  const teamOf = (teamId: string, stats: { code?: string }) => stats.code ?? teamId;

  competitions[id] = {
    name: competition.name,
    kind: competition.kind,
    scope: competition.scope,
    places: competition.places.map((p) => ({ place: p.place, clubId: track(p.teamId) })),
    table: competition.table?.map((row) => ({
      pos: row.pos,
      clubId: track(teamOf(row.teamId, row.stats as { code?: string })),
      group: row.teamId.includes(":") ? row.teamId.split(":")[0] : undefined,
      // Nation League and Junior use the league table: Home / Away and bonus, without the match list.
      stats: competition.kind === "nation-table" ? { ...row.stats, matches: [] } : undefined,
      games: row.stats.games,
      won: row.stats.won,
      draw: row.stats.draw,
      lose: row.stats.lose,
      pointsPlus: row.stats.pointsPlus,
      pointsMinus: row.stats.pointsMinus,
      bilans: row.stats.bilans,
    })),
    // Individual: one line per rider, with the points and the place of every round.
    individualTable: competition.individualTable?.map((row) => ({
      pos: row.pos,
      riderId: track(row.riderId),
      points: row.points,
      wins: row.wins,
      perRound: row.perRound,
      places: row.places,
    })),
    // Tournaments: the result of every round group (r1-1, sf-2, final ...), best first.
    stages: competition.stages?.map((stage) => ({
      id: stage.id.startsWith(`${id}-`) ? stage.id.slice(id.length + 1) : stage.id,
      rows: stage.rows.map((row) => ({
        clubId: track(row.teamId),
        position: row.position,
        points: row.points,
      })),
    })),
    rounds: competition.rounds?.map((round) => ({
      id: round.id,
      label: round.label,
      pairs: round.pairs.map((pair) => ({
        id: pair.id,
        first: track(pair.first),
        second: track(pair.second),
        score: pair.score,
        winner: pair.winner,
        // Cup and SuperCup: the matches of the pair (a leg opens its match page).
        legs:
          competition.kind === "cup" || competition.kind === "supercup"
            ? legsOf(id, round, pair)
            : undefined,
      })),
    })),
  };
}

// Nation League, Junior and Games: every two-sided match with its nations and score (a score opens the match).
// The nations come from the season's fixture lists; the knockout of the Games is saved with them.
const fixtureSchema = z.array(
  z.object({
    id: z.string(),
    competitionId: z.string(),
    matchday: z.number(),
    homeId: z.string(),
    awayId: z.string(),
  }),
);
const fixtureLists = [
  ...fixtureSchema.parse(files.fixtures),
  ...fixtureSchema.parse(files.nationGames),
];
usedSet = usedNations;
for (const id of ["nation-league", "nation-junior", "nation-games"]) {
  const competition = competitions[id] as { fixtures?: unknown[] };
  const rows = fixtureLists
    .filter((fixture) => fixture.competitionId === id && fixture.homeId && fixture.awayId)
    .map((fixture) => {
      const stored = storedById.get(fixture.id);
      if (!stored) throw new Error(`${fixture.id}: no saved match in matches.json`);
      const score = matchScore(stored.heats);
      return {
        id: fixture.id,
        matchday: fixture.matchday,
        homeId: track(fixture.homeId)!,
        awayId: track(fixture.awayId)!,
        homeScore: score.home,
        awayScore: score.away,
      };
    });
  if (id === "nation-games") {
    // Knockout: the saved match of a pair carries its nations; it becomes the one leg of the pair.
    const games = competitions["nation-games"] as {
      rounds: { pairs: { id: string; legs?: unknown[] }[] }[];
    };
    for (const pair of games.rounds.flatMap((round) => round.pairs)) {
      const fixtureId = `nation-games-${pair.id}`;
      const stored = storedById.get(fixtureId);
      if (!stored?.homeId || !stored.awayId) throw new Error(`${fixtureId}: no saved match`);
      const score = matchScore(stored.heats);
      pair.legs = [
        {
          id: fixtureId,
          homeId: track(stored.homeId),
          awayId: track(stored.awayId),
          homeScore: score.home,
          awayScore: score.away,
        },
      ];
    }
  }
  competition.fixtures = rows;
}

// Riders as they were at the end of the season (age and club change in the next one).
const riderInfo = Object.fromEntries(
  archive.riders
    .filter((rider) => usedRiders.has(rider.id))
    .map((rider) => {
      usedClubs.add(rider.clubId);
      return [
        rider.id,
        {
          name: rider.name,
          age: rider.age,
          nation: rider.nation,
          clubId: rider.clubId,
          club: rider.club,
        },
      ];
    }),
);
for (const id of usedRiders) {
  if (!riderInfo[id]) throw new Error(`Rider "${id}" is not in the archive of ${SEASON}`);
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

const nationInfo = Object.fromEntries(
  nations
    .filter((nation) => usedNations.has(nation.code))
    .map((nation) => [nation.code, { name: nation.name, color: nation.color }]),
);
for (const code of usedNations) {
  if (!nationInfo[code]) throw new Error(`Nation "${code}" is not in data/${SEASON}/nations.json`);
}

const out = `sports/speedway/data/history/${SEASON}-competitions.json`;
mkdirSync("sports/speedway/data/history", { recursive: true });
writeFileSync(
  out,
  JSON.stringify({
    seasonId: SEASON,
    clubs: clubInfo,
    nations: nationInfo,
    riders: riderInfo,
    competitions,
  }),
);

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
for (const warning of warnings) console.warn(`WARNING ${warning}`);
