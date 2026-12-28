import { readFileSync } from "node:fs";

import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import {
  ridersWithEdits,
  type HistoryInput,
  type SeasonRow,
} from "../sports/speedway/sim/season-end/input";

/** Input of the history builders from backups/<season>/ and data/<season>/. */
export function readHistoryInput(seasonId: string): HistoryInput {
  const files = SEASON_FILES[seasonId as SeasonId];
  if (!files) throw new Error(`Unknown season "${seasonId}"`);
  const read = (file: string) => JSON.parse(readFileSync(`backups/${seasonId}/${file}`, "utf8"));
  const rows = read("matches.json") as SeasonRow[];
  return {
    seasonId,
    files: { ...files, riders: ridersWithEdits(files.riders, seasonId, rows) },
    archive: read("archive.json") as SeasonArchive,
    rows,
  };
}

export function seasonArg(fallback = "season-1"): string {
  const i = process.argv.indexOf("--season");
  return i >= 0 ? process.argv[i + 1]! : fallback;
}
