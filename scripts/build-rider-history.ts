import { readFileSync, writeFileSync } from "node:fs";

import { buildRiderNumbers } from "../sports/speedway/sim/rider-profile/build";
import type { StoredMatch } from "../sports/speedway/sim/results-store";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import { grandPrixDefinitionSchema } from "../sports/speedway/types/grand-prix";
import {
  individualDefinitionSchema,
  storedTournamentSchema,
  type StoredTournament,
} from "../sports/speedway/types/individual";
import type { RiderSeasonFile } from "../sports/speedway/types/rider-profile";
import { storedTeamEventSchema, type StoredTeamEvent } from "../sports/speedway/types/team-event";

/**
 * Numbers of every rider of a finished season for the rider panel (Teams > Riders).
 * pnpm dlx tsx scripts/build-rider-history.ts --season season-1
 * Reads backups/<season>/matches.json and archive.json, writes data/history/<season>-riders.json.
 * Then register the file in api/rider-profile.ts.
 */
const i = process.argv.indexOf("--season");
const season = i >= 0 ? process.argv[i + 1]! : "season-1";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const rows = read(`backups/${season}/matches.json`) as { fixture_id: string; data: unknown }[];
const archive = read(`backups/${season}/archive.json`) as SeasonArchive;
const leagues = read(`sports/speedway/data/history/${season}-league.json`);
const competitions = read(`sports/speedway/data/history/${season}-competitions.json`);

type Side = { id: string; homeId: string; awayId: string };

/** Clubs / nations of the matches that do not keep them in their own record. */
const sides = new Map<string, { homeId: string; awayId: string }>();
for (const file of ["fixtures", "nation-games"]) {
  for (const f of read(`sports/speedway/data/${season}/${file}.json`)) {
    if (f.homeId && f.awayId) sides.set(f.id, f);
  }
}
for (const league of Object.values<{
  fixtures?: Side[];
  rounds?: { pairs: { legs?: Side[] }[] }[];
}>(leagues.leagues)) {
  for (const f of league.fixtures ?? []) sides.set(f.id, f);
}
for (const competition of Object.values<{
  fixtures?: Side[];
  rounds?: { pairs: { legs?: Side[] }[] }[];
}>(competitions.competitions)) {
  for (const f of competition.fixtures ?? []) sides.set(f.id, f);
  for (const round of competition.rounds ?? []) {
    for (const pair of round.pairs) for (const leg of pair.legs ?? []) sides.set(leg.id, leg);
  }
}

const matches: Record<string, StoredMatch> = {};
const events: [string, StoredTeamEvent][] = [];
const tournaments: [string, StoredTournament][] = [];

for (const row of rows) {
  const id = row.fixture_id;
  if (!row.data || id.startsWith("squad-") || id.startsWith("roster-")) continue;
  if (id.startsWith("event-")) {
    events.push([id.slice("event-".length), storedTeamEventSchema.parse(row.data)]);
  } else if (id.startsWith("individual-")) {
    // Cycle and field records are lists of riders, not tournaments.
    const parsed = storedTournamentSchema.safeParse(row.data);
    if (parsed.success) tournaments.push([id, parsed.data]);
  } else {
    matches[id] = row.data as StoredMatch;
  }
}

const unknown: string[] = [];
const build = buildRiderNumbers({
  matches,
  sidesOf: (id, match) => {
    const found =
      match.homeId && match.awayId ? { homeId: match.homeId, awayId: match.awayId } : sides.get(id);
    if (!found) unknown.push(id);
    return found ?? null;
  },
  events,
  tournaments,
  individual: individualDefinitionSchema.parse(
    read(`sports/speedway/data/${season}/individual.json`),
  ),
  grandPrix: grandPrixDefinitionSchema.parse(
    read(`sports/speedway/data/${season}/grand-prix.json`),
  ),
});
if (unknown.length) throw new Error(`No clubs for: ${unknown.slice(0, 10).join(", ")}`);

const riders: RiderSeasonFile["riders"] = Object.fromEntries(
  [...build.riders].map(([id, numbers]) => [id, { ...numbers, medals: [] }]),
);
for (const medal of archive.medals) {
  for (const riderId of medal.riderIds) {
    riders[riderId] ??= { stats: [], games: [], medals: [] };
    riders[riderId].medals.push({ competitionId: medal.competitionId, place: medal.place });
  }
}

const file: RiderSeasonFile = { seasonId: season, matches: build.matches, riders };
const out = `sports/speedway/data/history/${season}-riders.json`;
writeFileSync(out, JSON.stringify(file));
console.log(
  `${out}: ${Object.keys(riders).length} riders, ${Object.keys(build.matches).length} matches, ${archive.medals.length} medals`,
);
