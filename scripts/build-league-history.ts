import { mkdirSync, writeFileSync } from "node:fs";

import { buildLeagueHistory } from "../sports/speedway/sim/season-end/league-history";
import { readHistoryInput, seasonArg } from "./history-input";

/**
 * pnpm dlx tsx scripts/build-league-history.ts [--season season-1]
 * Writes sports/speedway/data/history/<season>-league.json.
 */
const season = seasonArg();
const history = buildLeagueHistory(readHistoryInput(season));
const out = `sports/speedway/data/history/${season}-league.json`;
mkdirSync("sports/speedway/data/history", { recursive: true });
writeFileSync(out, JSON.stringify(history));
console.log(`Saved ${out}`);
