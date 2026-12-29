import { readFileSync, writeFileSync } from "node:fs";

import { CURRENT_SEASON_ID } from "../sports/speedway/data/seasons";
import { applyStoredRiders } from "../sports/speedway/data/stored-riders";
import { storedRiderSchema, type StoredRider } from "../sports/speedway/types/roster-edit";
import { buildSeasonArchive } from "../sports/speedway/sim/archive/build";
import { PREFIXES_NOT_MATCHES } from "../sports/speedway/sim/archive/rows";
import { summarizeMatch, type MatchSummary } from "../sports/speedway/sim/match-summary";
import type { StoredMatch } from "../sports/speedway/sim/results-store";

/**
 * Builds the season archive from the backup file (no database needed).
 * pnpm dlx tsx scripts/build-archive.ts
 * Always the CURRENT season (the archive uses its fixtures and riders):
 * reads backups/<season>/matches.json, writes backups/<season>/archive.json.
 */
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1]! : fallback;
};

const rows = JSON.parse(
  readFileSync(arg("--in", `backups/${CURRENT_SEASON_ID}/matches.json`), "utf8"),
) as {
  fixture_id: string;
  data: StoredMatch | null;
  summary?: MatchSummary | null;
}[];

// Skills, transfers and new riders saved in Teams > Riders.
const rosterPrefix = `roster-${CURRENT_SEASON_ID}-`;
const edits = new Map<string, StoredRider>();
for (const row of rows) {
  if (!row.fixture_id.startsWith(rosterPrefix)) continue;
  const parsed = storedRiderSchema.safeParse(row.data);
  if (parsed.success) edits.set(row.fixture_id.slice(rosterPrefix.length), parsed.data);
}
applyStoredRiders(edits);

const matches: Record<string, MatchSummary> = {};
const records: Record<string, unknown> = {};
for (const row of rows) {
  if (PREFIXES_NOT_MATCHES.some((p) => row.fixture_id.startsWith(p))) {
    if (row.data) records[row.fixture_id] = row.data;
    continue;
  }
  if (row.summary) matches[row.fixture_id] = row.summary;
  else if (row.data && Array.isArray(row.data.heats))
    matches[row.fixture_id] = summarizeMatch(row.data);
}

const archive = buildSeasonArchive({ seasonId: CURRENT_SEASON_ID, matches, records });
writeFileSync(
  arg("--out", `backups/${CURRENT_SEASON_ID}/archive.json`),
  JSON.stringify(archive, null, 2),
);

console.log(
  `Matches read: ${Object.keys(matches).length}, records: ${Object.keys(records).length}`,
);
const nameOf = new Map(archive.riders.map((r) => [r.id, r.name]));
for (const c of archive.competitions) {
  // Individual competitions list riders, the rest teams.
  const top = c.places
    .slice(0, 3)
    .map(
      (p) => `${p.place}. ${c.scope === "rider" ? (nameOf.get(p.teamId) ?? p.teamId) : p.teamId}`,
    )
    .join("  ");
  console.log(`${c.complete ? "OK " : "-- "} ${c.id.padEnd(34)} ${top || "(no places yet)"}`);
}
console.log(
  `Medals: ${archive.medals.length} (riders in medals: ${archive.medals.reduce((n, m) => n + m.riderIds.length, 0)})`,
);
console.log(`Not covered yet: ${archive.notCovered.join(", ") || "none"}`);
