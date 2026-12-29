import { applyStoredRiders } from "../../data/stored-riders";
import { storedHistorySchema, type StoredHistory } from "../../types/history";
import { storedRiderSchema, type StoredRider } from "../../types/roster-edit";
import { buildSeasonArchive } from "../archive/build";
import { PREFIXES_NOT_MATCHES } from "../archive/rows";
import { summarizeMatch, type MatchSummary } from "../match-summary";
import { buildSeasonStatus } from "../season-summary/status";
import { buildSeasonHistory } from "./build";
import { ridersWithEdits, type HistorySeasonFiles, type SeasonRow } from "./input";

export type SnapshotRow = SeasonRow & { summary?: MatchSummary | null };

/**
 * Database rows of the CURRENT season as match summaries and tournament records. Also applies the
 * rider edits to the riders in memory, so call it before building the archive.
 */
export function readSeasonResults(seasonId: string, rows: SnapshotRow[]) {
  const matches: Record<string, MatchSummary> = {};
  const records: Record<string, unknown> = {};
  const edits = new Map<string, StoredRider>();
  const rosterPrefix = `roster-${seasonId}-`;
  for (const { fixture_id: id, data, summary } of rows) {
    if (id.startsWith("roster-")) {
      const parsed = storedRiderSchema.safeParse(data);
      if (id.startsWith(rosterPrefix) && parsed.success) {
        edits.set(id.slice(rosterPrefix.length), parsed.data);
      }
    } else if (PREFIXES_NOT_MATCHES.some((prefix) => id.startsWith(prefix))) {
      if (data) records[id] = data;
    } else if (summary) matches[id] = summary;
    else if (data && Array.isArray(data.heats)) matches[id] = summarizeMatch(data);
  }
  applyStoredRiders(edits);
  return { matches, records };
}

/**
 * What `End season` saves, from every database row of the CURRENT season (the archive and the
 * status use its fixtures and rules). `unfinished` = names of competitions still open.
 */
export function buildSeasonSnapshot(
  seasonId: string,
  files: HistorySeasonFiles,
  rows: SnapshotRow[],
) {
  const { matches, records } = readSeasonResults(seasonId, rows);

  const unfinished = buildSeasonStatus({ matches, records })
    .filter((competition) => competition.state !== "finished")
    .map((competition) => competition.name);

  const archive = buildSeasonArchive({ seasonId, matches, records });
  const built = buildSeasonHistory({ seasonId, files, archive, rows });
  // Exactly what will come back from the jsonb column, checked before the season is closed.
  const history = JSON.parse(
    JSON.stringify({
      v: 1,
      club: built.club,
      league: built.league,
      competitions: built.competitions,
      riders: built.riders,
      roster: ridersWithEdits(files.riders, seasonId, rows),
    }),
  ) as StoredHistory;
  storedHistorySchema.parse(history);

  return { history, unfinished, warnings: built.warnings };
}
