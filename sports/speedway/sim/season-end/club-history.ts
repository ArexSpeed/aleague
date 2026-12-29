import { seasonHistorySchema, type HistoryKind } from "../../types/club-history";
import type { SeasonArchive } from "../archive/types";

/** Club results cut out of a season archive. Pure. */

function kindOf(id: string, kind: string): HistoryKind | null {
  if (kind === "league") return "league";
  if (id === "cup-cup") return "cup";
  if (id === "cup-supercup") return "supercup";
  if (id === "tournaments-pairs") return "pairs";
  if (id === "tournaments-fours") return "fours";
  if (id.startsWith("tournaments-regio-")) return "regio";
  return null;
}

export function buildClubHistory(archive: SeasonArchive) {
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

  return history;
}
