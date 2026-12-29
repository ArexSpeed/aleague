/**
 * Checks the season builder (sim/season-change/build-next.ts) on the season 2 files with a made-up
 * final order, without a database:
 *   pnpm dlx tsx scripts/check-season-build.ts
 */
import assert from "node:assert/strict";
import { z } from "zod";

import { fixtureSchema, riderSchema } from "../sports/speedway/data/schema";
import { assertSeasonFiles } from "../sports/speedway/data/season";
import { SEASON_FILES } from "../sports/speedway/data/seasons";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import {
  buildNextSeason,
  NATION_GAMES_SEEDS,
} from "../sports/speedway/sim/season-change/build-next";
import { MIN_JUNIORS } from "../sports/speedway/sim/season-change/juniors";

type Club = {
  id: string;
  short: string;
  leagueId: string;
  group?: string;
};

const files = SEASON_FILES["season-2"]!;
const clubs = files.clubs as unknown as Club[];
const riders = z.array(riderSchema).parse(files.riders);
const nationCodes = (files.nations as { code: string }[]).map((n) => n.code).reverse();

const table = (id: string, teamIds: string[]) => ({
  id,
  complete: true,
  places: teamIds.map((teamId, i) => ({ teamId, place: i + 1 })),
});
const leagueIds = [...new Set(clubs.map((c) => c.leagueId))];
const archive = {
  seasonId: "season-2",
  competitions: [
    ...leagueIds.map((id) =>
      table(
        id,
        clubs.filter((c) => c.leagueId === id).map((c) => c.id),
      ),
    ),
    table("nation-league", nationCodes),
    table(
      "individual-gp-open",
      riders.slice(0, 3).map((r) => r.id),
    ),
    table(
      "individual-gp-junior",
      riders
        .filter((r) => r.age < JUNIOR_MAX_AGE)
        .slice(0, 3)
        .map((r) => r.id),
    ),
    table("cup-supercup", [clubs[0]!.id]),
  ],
} as unknown as SeasonArchive;

const input = { files, riders, archive, season: 3 };
const next = buildNextSeason(input);
assert.deepEqual(buildNextSeason(input), next, "the same input gives the same season");
assertSeasonFiles(next.files);

const nextClubs = next.files.clubs as unknown as Club[];
assert.deepEqual(nextClubs.map((c) => c.id).sort(), clubs.map((c) => c.id).sort(), "clubs");
for (const id of leagueIds) {
  assert.equal(
    nextClubs.filter((c) => c.leagueId === id).length,
    clubs.filter((c) => c.leagueId === id).length,
    `${id}: number of clubs`,
  );
}

const nextRiders = z.array(riderSchema).parse(next.files.riders);
assert.equal(nextRiders.length, riders.length + next.juniors.length, "riders + juniors");
assert.equal(new Set(nextRiders.map((r) => r.id)).size, nextRiders.length, "rider ids are unique");
const byId = new Map(nextRiders.map((r) => [r.id, r]));
for (const rider of riders) {
  const after = byId.get(rider.id)!;
  assert.equal(after.age, rider.age + 1, `${rider.id}: age +1`);
  assert.equal(after.clubId, rider.clubId, `${rider.id}: no transfers`);
}
for (const club of nextClubs) {
  const juniors = nextRiders.filter(
    (r) => (r.clubId === club.id || r.clubId === club.short) && r.age <= JUNIOR_MAX_AGE,
  );
  assert.ok(juniors.length >= MIN_JUNIORS, `${club.id}: ${juniors.length} juniors`);
}

const fixtures = z.array(fixtureSchema).parse(next.files.fixtures);
assert.equal(new Set(fixtures.map((f) => f.id)).size, fixtures.length, "fixture ids are unique");
assert.ok(!fixtures.some((f) => f.competitionId.startsWith("regional-")), "no regional leagues");
const leagueOf = new Map(nextClubs.map((c) => [c.id, c.leagueId]));
const busy = new Set<string>();
for (const f of fixtures.filter((f) => leagueIds.includes(f.competitionId))) {
  assert.equal(leagueOf.get(f.homeId), f.competitionId, `${f.id}: home club`);
  assert.equal(leagueOf.get(f.awayId), f.competitionId, `${f.id}: away club`);
  for (const club of [f.homeId, f.awayId]) {
    assert.ok(!busy.has(`${club}@${f.week}`), `${club} plays twice in week ${f.week}`);
    busy.add(`${club}@${f.week}`);
  }
}

const games = z.array(fixtureSchema).parse(next.files.nationGames);
for (const [group, places] of Object.entries(NATION_GAMES_SEEDS)) {
  const matches = games.filter((f) => f.stage === "regular" && f.group === group);
  assert.deepEqual(
    [...new Set(matches.flatMap((f) => [f.homeId, f.awayId]))].sort(),
    places.map((place) => nationCodes[place - 1]!).sort(),
    `Nation Games ${group}`,
  );
  const pairs = matches.map((f) => [f.homeId, f.awayId].sort().join("-"));
  assert.equal(new Set(pairs).size, 6, `Nation Games ${group}: everybody meets once`);
}

assert.equal((next.files.superCup as { defender: string }).defender, clubs[0]!.id);
assert.equal((next.files.cup as { seed: string }).seed, "cup-s3");
assert.equal((next.files.grandPrix as { seed: string }).seed, "gp-s3");

console.log(
  `check-season-build: OK (${next.moves.length} moves, ${next.juniors.length} juniors, ${fixtures.length} fixtures)`,
);
