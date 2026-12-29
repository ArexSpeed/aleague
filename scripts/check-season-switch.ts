import assert from "node:assert/strict";

import { CURRENT_SEASON_ID, DEFAULT_SEASON_ID } from "../sports/speedway/data/current-season";
import { SEASON_NUMBERS } from "../sports/speedway/data/history/seasons";
import { CLUB_BY_REF, CLUBS, switchSeason } from "../sports/speedway/data/season";
import { SEASON_FILES, SEASON_IDS, type SeasonFiles } from "../sports/speedway/data/seasons";
import { parseHistoryMatchId } from "../sports/speedway/sim/history-match-id";
import { FIXTURE_BY_ID } from "../sports/speedway/sim/match-setup";

/**
 * pnpm dlx tsx scripts/check-season-switch.ts
 * A made-up season 3 (season 2 with one renamed club): everything built from the season data must
 * follow the switch and come back.
 */
const files = structuredClone(SEASON_FILES[DEFAULT_SEASON_ID]!) as SeasonFiles;
const club = files.clubs[0]!;
const oldName = club.name;
club.name = "Switch Test";
files.fixtures = files.fixtures.slice(1);
const removed = SEASON_FILES[DEFAULT_SEASON_ID]!.fixtures[0]!.id;
const total = FIXTURE_BY_ID.size;

assert.equal(parseHistoryMatchId("s2-x"), null);
SEASON_FILES["season-3"] = files;
switchSeason("season-3");

assert.equal(CURRENT_SEASON_ID, "season-3");
assert.equal(CLUBS[0]!.name, "Switch Test");
assert.equal(CLUB_BY_REF.get(club.id)!.name, "Switch Test");
assert.equal(FIXTURE_BY_ID.size, total - 1);
assert.ok(!FIXTURE_BY_ID.has(removed));
assert.deepEqual([...SEASON_NUMBERS], ["1", "2", "3"]);
assert.deepEqual([...SEASON_IDS], ["season-1", "season-2", "season-3"]);
assert.deepEqual(parseHistoryMatchId("s2-x"), { season: "2", fixtureId: "x" });

switchSeason(DEFAULT_SEASON_ID);
assert.equal(CLUBS[0]!.name, oldName);
assert.equal(FIXTURE_BY_ID.size, total);
assert.deepEqual([...SEASON_IDS], ["season-1", "season-2"]);

console.log("check-season-switch: OK");
