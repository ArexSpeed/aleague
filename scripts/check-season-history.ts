import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { CURRENT_SEASON_ID, SEASON_FILES } from "../sports/speedway/data/seasons";
import { applyStoredRiders } from "../sports/speedway/data/stored-riders";
import { buildSeasonArchive } from "../sports/speedway/sim/archive/build";
import { PREFIXES_NOT_MATCHES } from "../sports/speedway/sim/archive/rows";
import { summarizeMatch, type MatchSummary } from "../sports/speedway/sim/match-summary";
import { buildSeasonHistory } from "../sports/speedway/sim/season-end/build";
import type { SeasonRow } from "../sports/speedway/sim/season-end/input";
import { storedRiderSchema, type StoredRider } from "../sports/speedway/types/roster-edit";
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
  const rows = JSON.parse(readFileSync(file, "utf8")) as SeasonRow[];
  const matches: Record<string, MatchSummary> = {};
  const records: Record<string, unknown> = {};
  const edits = new Map<string, StoredRider>();
  const rosterPrefix = `roster-${CURRENT_SEASON_ID}-`;
  for (const { fixture_id: id, data } of rows) {
    if (!data) continue;
    if (id.startsWith(rosterPrefix)) {
      const parsed = storedRiderSchema.safeParse(data);
      if (parsed.success) edits.set(id.slice(rosterPrefix.length), parsed.data);
    } else if (PREFIXES_NOT_MATCHES.some((p) => id.startsWith(p))) records[id] = data;
    else if (Array.isArray(data.heats)) matches[id] = summarizeMatch(data);
  }
  applyStoredRiders(edits);
  const archive = buildSeasonArchive({ seasonId: CURRENT_SEASON_ID, matches, records });
  const history = buildSeasonHistory({
    seasonId: CURRENT_SEASON_ID,
    files: SEASON_FILES[CURRENT_SEASON_ID],
    archive,
    rows,
  });
  const size = (value: unknown) => `${Math.round(JSON.stringify(value).length / 1024)} KB`;
  console.log(
    `${CURRENT_SEASON_ID}: league ${size(history.league)}, competitions ${size(history.competitions)}, ` +
      `clubs ${size(history.club)}, riders ${size(history.riders)}, roster edits ${edits.size}`,
  );
  for (const warning of history.warnings) console.warn(`WARNING ${warning}`);
}

console.log("check-season-history: OK");
