import { readFileSync, writeFileSync } from "node:fs";

import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import { buildClubHistory } from "../sports/speedway/sim/season-end/club-history";
import { seasonArg } from "./history-input";

/**
 * pnpm dlx tsx scripts/build-club-history.ts [--season season-1]
 * Writes sports/speedway/data/history/<season>.json. Register it in data/history.ts.
 */
const season = seasonArg();
const archive = JSON.parse(readFileSync(`backups/${season}/archive.json`, "utf8")) as SeasonArchive;
const out = `sports/speedway/data/history/${season}.json`;
writeFileSync(out, JSON.stringify(buildClubHistory(archive)));
console.log(`Saved ${out}`);
