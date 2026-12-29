import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { CURRENT_SEASON_ID } from "../sports/speedway/data/seasons";
import { PREFIXES_NOT_MATCHES } from "../sports/speedway/sim/archive/rows";
import { summarizeMatch, type MatchSummary } from "../sports/speedway/sim/match-summary";
import type { StoredMatch } from "../sports/speedway/sim/results-store";
import { buildSeasonStatus } from "../sports/speedway/sim/season-summary/status";

/**
 * pnpm dlx tsx scripts/check-season-summary.ts
 * Checks the empty season, then prints the status of the backup of the current season (if present).
 */
const empty = buildSeasonStatus({ matches: {}, records: {} });
assert.ok(empty.every((c) => c.state === "not-started" && c.total > 0));
assert.equal(new Set(empty.map((c) => c.id)).size, empty.length, "unique ids");
const totalOf = (id: string) => empty.find((c) => c.id === id)?.total;
assert.deepEqual(
  ["east-gold", "west-gold", "east-silver", "west-silver"].map(totalOf),
  [30, 32, 20, 20],
);

const file = `backups/${CURRENT_SEASON_ID}/matches.json`;
if (existsSync(file)) {
  const rows = JSON.parse(readFileSync(file, "utf8")) as { fixture_id: string; data: unknown }[];
  const matches: Record<string, MatchSummary> = {};
  const records: Record<string, unknown> = {};
  for (const { fixture_id: id, data } of rows) {
    if (!data) continue;
    if (PREFIXES_NOT_MATCHES.some((p) => id.startsWith(p))) records[id] = data;
    else if (Array.isArray((data as StoredMatch).heats))
      matches[id] = summarizeMatch(data as StoredMatch);
  }
  const status = buildSeasonStatus({ matches, records });
  for (const c of status) {
    console.log(`${c.state.padEnd(12)} ${c.id.padEnd(34)} ${c.played}/${c.total} ${c.unit}`);
  }
  console.log(`${status.filter((c) => c.state === "finished").length}/${status.length} finished`);
}

console.log("check-season-summary: OK");
