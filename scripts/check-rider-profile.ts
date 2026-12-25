import { readFileSync } from "node:fs";

import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import type { RiderSeasonFile } from "../sports/speedway/types/rider-profile";

/**
 * The rider panel file of a finished season must agree with the season archive.
 * pnpm dlx tsx scripts/check-rider-profile.ts
 */
const read = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
const archive = read<SeasonArchive>("backups/season-1/archive.json");
const file = read<RiderSeasonFile>("sports/speedway/data/history/season-1-riders.json");

/** Archive competition id -> panel competition id. */
const panelId = (id: string) =>
  id
    .replace(/^cup-(cup|supercup)$/, "$1")
    .replace(/^tournaments-regio-g\d+$/, "tournaments-regio")
    .replace(/^individual-country-[a-z]{3}-/, "country-")
    .replace(/^individual-gp-/, "gp-");

let checked = 0;
const errors: string[] = [];
const line = (riderId: string, competition: string) =>
  file.riders[riderId]?.stats.find((item) => item.competition === competition);

for (const competition of archive.competitions) {
  const id = panelId(competition.id);
  // Regio is split into groups in the archive, the panel adds them up.
  if (id !== "tournaments-regio") {
    for (const { riderId, stats } of competition.riderStats) {
      const found = line(riderId, id);
      checked++;
      if (
        found?.kind !== "team" ||
        found.heats !== stats.heats ||
        found.points !== stats.points ||
        found.bonus !== stats.bonus ||
        found.matches !== stats.matches
      ) {
        errors.push(`${competition.id} ${riderId}: heats/points differ`);
      }
    }
  }
  for (const row of competition.individualTable ?? []) {
    const found = line(row.riderId, id);
    checked++;
    if (found?.kind !== "individual" || found.points !== row.points || found.place !== row.pos) {
      errors.push(
        `${competition.id} ${row.riderId}: archive ${row.pos}/${row.points}, panel ${JSON.stringify(found)}`,
      );
    }
  }
}

console.log(`checked ${checked} rider lines, ${errors.length} differences`);
if (errors.length) {
  console.log(errors.slice(0, 20).join("\n"));
  process.exit(1);
}
