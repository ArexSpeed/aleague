import assert from "node:assert/strict";
import { z } from "zod";

import {
  clubSchema,
  fixtureSchema,
  leagueSeasonSchema,
  riderSchema,
} from "../sports/speedway/data/schema";
import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1]! : fallback;
};
const seasonId = arg("--season", "season-2") as SeasonId;
const previousId = arg("--previous", "season-1") as SeasonId;
const files = SEASON_FILES[seasonId];
const previous = SEASON_FILES[previousId];
assert.ok(files && previous, "unknown season");

const season = leagueSeasonSchema.parse(files.competitions);
const clubs = z.array(clubSchema).parse(files.clubs);
const riders = z.array(riderSchema).parse(files.riders);
const fixtures = z.array(fixtureSchema).parse(files.fixtures);
const oldRiders = z.array(riderSchema).parse(previous.riders);
const oldClubs = z.array(clubSchema).parse(previous.clubs);
const teams = new Map(
  (files.competitions as { competitions: { id: string; teams: number }[] }).competitions.map(
    (c) => [c.id, c.teams],
  ),
);

for (const league of season.competitions) {
  const members = clubs.filter((c) => c.leagueId === league.id);
  assert.equal(members.length, teams.get(league.id), `${league.id}: number of clubs`);
  const regular = league.stages[0]!;
  if (regular.type === "double-round-robin" && regular.groups.length > 1) {
    for (const group of regular.groups) {
      assert.equal(
        members.filter((c) => c.group === group.id).length,
        group.size,
        `${league.id}/${group.id}`,
      );
    }
  } else {
    assert.ok(
      members.every((c) => c.group === undefined),
      `${league.id}: no groups`,
    );
  }
}

assert.deepEqual(clubs.map((c) => c.id).sort(), oldClubs.map((c) => c.id).sort(), "clubs");
assert.deepEqual(riders.map((r) => r.id).sort(), oldRiders.map((r) => r.id).sort(), "riders");
const clubIds = new Set(clubs.map((c) => c.id));
const clubRefs = new Set(clubs.flatMap((c) => [c.id, c.short]));
for (const rider of riders) {
  const before = oldRiders.find((r) => r.id === rider.id)!;
  assert.equal(rider.age, before.age + 1, `${rider.id}: age +1`);
  assert.equal(rider.clubId, before.clubId, `${rider.id}: no transfers`);
  assert.equal(rider.nation, before.nation, `${rider.id}: same nation`);
  assert.equal(rider.form, before.form, `${rider.id}: form unchanged`);
  assert.ok(clubRefs.has(rider.clubId), `${rider.id}: unknown club`);
}
for (const club of clubs) {
  const count = riders.filter((r) => r.clubId === club.id || r.clubId === club.short).length;
  assert.ok(count >= 7, `${club.id}: at least 7 riders`);
}

assert.equal(new Set(fixtures.map((f) => f.id)).size, fixtures.length, "fixture ids are unique");
const leagueOf = new Map(clubs.map((c) => [c.id, c.leagueId]));
for (const f of fixtures.filter((f) => teams.has(f.competitionId))) {
  assert.equal(leagueOf.get(f.homeId), f.competitionId, `${f.id}: home club is in another league`);
  assert.equal(leagueOf.get(f.awayId), f.competitionId, `${f.id}: away club is in another league`);
}

const supercup = files.superCup as { defender: string | null };
const gp = files.grandPrix as { previousTop: Record<string, string[]> };
if (seasonId !== "season-1") {
  assert.ok(supercup.defender && clubIds.has(supercup.defender), "SuperCup defender is a club");
  const riderIds = new Set(riders.map((r) => r.id));
  for (const [division, top] of Object.entries(gp.previousTop)) {
    assert.ok(top.length <= 3, `GP ${division}: at most 3`);
    if (division === "junior") {
      for (const id of top) {
        assert.ok(
          riders.find((r) => r.id === id)!.age <= JUNIOR_MAX_AGE,
          `GP junior: ${id} is too old`,
        );
      }
    }
    assert.ok(
      top.every((id) => riderIds.has(id)),
      `GP ${division}: unknown rider`,
    );
  }
}

console.log(`check-season-data (${seasonId} after ${previousId}): OK`);
