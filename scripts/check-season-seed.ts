import assert from "node:assert/strict";

import {
  CURRENT_FILES,
  CURRENT_SEASON_ID,
  FIRST_SEASON_ID,
  SEASON_FILES,
} from "../sports/speedway/data/seasons";
import { eventSeed } from "../sports/speedway/sim/team-event/setup";
import { matchSeed } from "../sports/speedway/sim/match-seed";

assert.equal(matchSeed("season-1", "ekstraliga-r1-m1", 0), "ekstraliga-r1-m1");
assert.equal(matchSeed("season-1", "ekstraliga-r1-m1", 7), "ekstraliga-r1-m1:7");
assert.equal(eventSeed("nation-pairs-final", 0, "season-1"), "nation-pairs-final");
assert.equal(eventSeed("nation-pairs-final", 7, "season-1"), "nation-pairs-final:7");

assert.equal(matchSeed("season-2", "ekstraliga-r1-m1", 0), "season-2:ekstraliga-r1-m1");
assert.equal(matchSeed("season-2", "ekstraliga-r1-m1", 7), "season-2:ekstraliga-r1-m1:7");
assert.notEqual(matchSeed("season-2", "ekstraliga-r1-m1", 0), matchSeed("season-1", "ekstraliga-r1-m1", 0));
assert.equal(eventSeed("nation-pairs-final", 0, "season-2"), "season-2:nation-pairs-final");

assert.ok(CURRENT_SEASON_ID in SEASON_FILES, "current season is not registered");
assert.ok(FIRST_SEASON_ID in SEASON_FILES, "first season is not registered");
assert.equal(CURRENT_FILES, SEASON_FILES[CURRENT_SEASON_ID]);

console.log("season seed checks passed");
