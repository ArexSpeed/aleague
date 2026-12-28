import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { CURRENT_SEASON_ID, SEASON_FILES } from "../sports/speedway/data/seasons";
import { buildSeasonHistory } from "../sports/speedway/sim/season-end/build";
import { buildSeasonSnapshot, type SnapshotRow } from "../sports/speedway/sim/season-end/snapshot";
import { readHistoryInput } from "./history-input";

/**
 * pnpm dlx tsx scripts/check-season-history.ts
 * 1. Season 1 rebuilt from the backup must equal the files in the repo.
 * 2. The current season must build from its backup (nothing is written).
 */
const saved = (name: string) =>
  JSON.parse(readFileSync(`sports/speedway/data/history/${name}.json`, "utf8"));
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

const first = buildSeasonHistory(readHistoryInput("season-1"));
assert.deepStrictEqual(plain(first.club), saved("season-1"), "club history");
assert.deepStrictEqual(plain(first.league), saved("season-1-league"), "league history");
assert.deepStrictEqual(plain(first.competitions), saved("season-1-competitions"), "competitions");
assert.deepStrictEqual(plain(first.riders), saved("season-1-riders"), "riders");
console.log("season-1: same as the files in the repo");

const file = `backups/${CURRENT_SEASON_ID}/matches.json`;
if (existsSync(file)) {
  const rows = JSON.parse(readFileSync(file, "utf8")) as SnapshotRow[];
  const { history, unfinished, warnings } = buildSeasonSnapshot(
    CURRENT_SEASON_ID,
    SEASON_FILES[CURRENT_SEASON_ID],
    rows,
  );
  const size = (value: unknown) => `${Math.round(JSON.stringify(value).length / 1024)} KB`;
  console.log(
    `${CURRENT_SEASON_ID}: league ${size(history.league)}, competitions ${size(history.competitions)}, ` +
      `clubs ${size(history.club)}, riders ${size(history.riders)}, roster ${history.roster.length}`,
  );
  for (const warning of warnings) console.warn(`WARNING ${warning}`);
  console.log(`not finished: ${unfinished.join(", ") || "none"}`);
}

console.log("check-season-history: OK");
