import { readFileSync, writeFileSync } from "node:fs";

import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import { seasonHistorySchema, type HistoryKind } from "../sports/speedway/types/club-history";

/**
 * Cuts the club results out of a season archive (the output of scripts/build-archive.ts).
 * pnpm dlx tsx scripts/build-club-history.ts [--in backups/season-1/archive.json] [--out sports/speedway/data/history/season-1.json]
 * Then register the file in sports/speedway/data/history.ts.
 */
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1]! : fallback;
};

const archive = JSON.parse(
  readFileSync(arg("--in", "backups/season-1/archive.json"), "utf8"),
) as SeasonArchive;

function kindOf(id: string, kind: string): HistoryKind | null {
  if (kind === "league") return "league";
  if (id === "cup-cup") return "cup";
  if (id === "cup-supercup") return "supercup";
  if (id === "tournaments-pairs") return "pairs";
  if (id === "tournaments-fours") return "fours";
  if (id.startsWith("tournaments-regio-")) return "regio";
  return null;
}

const competitions = archive.competitions.flatMap((competition) => {
  const kind = kindOf(competition.id, competition.kind);
  if (!kind || competition.scope !== "club") return [];
  const table = new Map((competition.table ?? []).map((row) => [row.teamId, row.stats]));

  return [
    {
      id: competition.id,
      name: competition.name,
      kind,
      places: competition.places.map(({ teamId, place }) => {
        const stats = kind === "league" ? table.get(teamId) : undefined;
        return stats
          ? {
              teamId,
              place,
              points: stats.points,
              won: stats.won,
              draw: stats.draw,
              lose: stats.lose,
            }
          : { teamId, place };
      }),
    },
  ];
});

const history = seasonHistorySchema.parse({ seasonId: archive.seasonId, competitions });
writeFileSync(arg("--out", "sports/speedway/data/history/season-1.json"), JSON.stringify(history));
console.log(
  `${archive.seasonId}: ${history.competitions.length} competitions, ` +
    `${history.competitions.reduce((n, c) => n + c.places.length, 0)} places`,
);
