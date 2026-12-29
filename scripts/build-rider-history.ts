import { readFileSync, writeFileSync } from "node:fs";

import { buildRiderHistory } from "../sports/speedway/sim/season-end/rider-history";
import { readHistoryInput, seasonArg } from "./history-input";

/**
 * pnpm dlx tsx scripts/build-rider-history.ts [--season season-1]
 * Needs the league and competitions history files of the season. Writes
 * sports/speedway/data/history/<season>-riders.json; register it in api/rider-profile.ts.
 */
const season = seasonArg();
const read = (name: string) =>
  JSON.parse(readFileSync(`sports/speedway/data/history/${season}-${name}.json`, "utf8"));
const file = buildRiderHistory(readHistoryInput(season), read("league"), read("competitions"));
const out = `sports/speedway/data/history/${season}-riders.json`;
writeFileSync(out, JSON.stringify(file));
console.log(`Saved ${out}`);
