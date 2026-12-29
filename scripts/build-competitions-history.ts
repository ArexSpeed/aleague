import { mkdirSync, writeFileSync } from "node:fs";

import { buildCompetitionsHistory } from "../sports/speedway/sim/season-end/competitions-history";
import { readHistoryInput, seasonArg } from "./history-input";

/**
 * pnpm dlx tsx scripts/build-competitions-history.ts [--season season-1]
 * Writes sports/speedway/data/history/<season>-competitions.json.
 */
const season = seasonArg();
const { history, warnings } = buildCompetitionsHistory(readHistoryInput(season));
const out = `sports/speedway/data/history/${season}-competitions.json`;
mkdirSync("sports/speedway/data/history", { recursive: true });
writeFileSync(out, JSON.stringify(history));
console.log(`Saved ${out}`);
for (const warning of warnings) console.warn(`WARNING ${warning}`);
