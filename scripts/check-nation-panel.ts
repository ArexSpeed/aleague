import assert from "node:assert/strict";

import { NATION_STATS_SOURCES } from "../sports/speedway/competitions-config";
import {
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "../sports/speedway/data/season";
import fixturesJson from "../sports/speedway/data/season-1/fixtures.json";
import gamesJson from "../sports/speedway/data/season-1/nation-games.json";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import {
  isMultiNation,
  nationFixtureLabel,
  nationFixtures,
  NATION_SOURCE_TAGS,
} from "../sports/speedway/sim/nation-panel";
import { eligibleRiders, squadKindOf } from "../sports/speedway/sim/national-squad";

/** Aside of a nation (sim/nation-panel.ts) against the season JSON. Pure: no api/*, no stored matches. */

type RawFixture = { competitionId: string; homeId: string; awayId: string };
const rawFixtures = [...fixturesJson, ...gamesJson] as unknown as RawFixture[];
const fixtures = [...SEASON_FIXTURES, ...NATION_GAMES_FIXTURES];

const TAGS = { league: "nation-league", junior: "nation-junior", games: "nation-games" } as const;
const EVENT_TAGS = {
  fours: "nation-fours",
  "junior-fours": "nation-junior-fours",
  pairs: "nation-pairs",
  "junior-pairs": "nation-junior-pairs",
} as const;
const LABEL = {
  league: /^R\d+$/,
  junior: /^R\d+$/,
  games: /^(G[1-3]|SF|3rd|Final)$/,
} as const;

assert.ok(NATIONS.length > 0, "no nations in nations.json");
const codes = new Set(NATIONS.map((nation) => nation.code));
for (const rider of RIDERS) {
  if (rider.nation) assert.ok(codes.has(rider.nation), `rider ${rider.id}: unknown nation ${rider.nation}`);
}

const rows: Record<string, number | string>[] = [];
const seenRiders = new Set<string>();

for (const nation of NATIONS) {
  const row: Record<string, number | string> = { nation: nation.code };

  for (const source of NATION_STATS_SOURCES) {
    const list = nationFixtures(source, nation.code, fixtures);

    if (isMultiNation(source)) {
      assert.equal(list.length, 0, `${nation.code} ${source}: expected no matches`);
      assert.equal(NATION_SOURCE_TAGS[source], EVENT_TAGS[source]);
      row[source] = 0;
      continue;
    }

    const expected = rawFixtures.filter(
      (fixture) =>
        fixture.competitionId === TAGS[source] &&
        (fixture.homeId === nation.code || fixture.awayId === nation.code),
    ).length;
    assert.ok(expected > 0, `${nation.code} ${source}: no fixtures in the data`);
    assert.equal(list.length, expected, `${nation.code} ${source}: match count`);

    const labels = list.map((fixture) => nationFixtureLabel(source, fixture));
    for (const label of labels) {
      assert.match(label, LABEL[source], `${nation.code} ${source}: label "${label}"`);
    }
    if (source !== "games") {
      assert.equal(new Set(labels).size, labels.length, `${nation.code} ${source}: duplicate labels`);
    }
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i - 1]!.matchday <= list[i]!.matchday, `${nation.code} ${source}: not in matchday order`);
    }
    row[source] = list.length;
  }

  const all = eligibleRiders(nation.code, "open");
  const juniors = eligibleRiders(nation.code, "junior");
  assert.ok(all.length > 0, `${nation.code}: no riders`);
  assert.ok(all.every((rider) => rider.nation === nation.code), `${nation.code}: foreign rider in the list`);

  const allIds = new Set(all.map((rider) => rider.id));
  assert.ok(juniors.every((rider) => rider.age <= JUNIOR_MAX_AGE), `${nation.code}: junior over age`);
  assert.ok(juniors.every((rider) => allIds.has(rider.id)), `${nation.code}: juniors not a subset of the nation`);

  for (const rider of all) {
    assert.ok(!seenRiders.has(rider.id), `rider ${rider.id} belongs to two nations`);
    seenRiders.add(rider.id);
  }
  row.riders = all.length;
  row.juniors = juniors.length;
  rows.push(row);
}

// Every source has a tag and the squad of the right kind (juniors play with the junior squad).
assert.equal(
  new Set(NATION_STATS_SOURCES.map((source) => NATION_SOURCE_TAGS[source])).size,
  NATION_STATS_SOURCES.length,
);
for (const source of NATION_STATS_SOURCES) {
  const junior = source === "junior" || source.startsWith("junior-");
  assert.equal(squadKindOf(NATION_SOURCE_TAGS[source]), junior ? "junior" : "open", `${source}: squad kind`);
}
assert.deepEqual(
  [...NATION_STATS_SOURCES],
  ["league", "junior", "games", "fours", "junior-fours", "pairs", "junior-pairs"],
);

console.table(rows);
console.log("check-nation-panel: OK");