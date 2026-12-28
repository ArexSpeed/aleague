import { cache } from "react";
import { connection } from "next/server";

import type { RiderRaw } from "@/sports/speedway/data/schema";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { CURRENT_SEASON_ID, type SeasonId } from "@/sports/speedway/data/seasons";
import { seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { readEditedRiders } from "@/sports/speedway/sim/roster-edits";
import { readClosedSeasons, readHistoryData } from "@/sports/speedway/sim/season-store";
import { storedHistorySchema, type StoredHistory } from "@/sports/speedway/types/history";

/** Finished seasons, oldest first: season 1 (repo) and every season closed in the database. */
export const getHistorySeasons = cache(async (): Promise<HistorySeasonId[]> => {
  await connection();
  const closed = await readClosedSeasons().catch((error: unknown) => {
    console.error("readClosedSeasons failed", error);
    return [];
  });
  return [...new Set(["1", ...closed])].sort((a, b) => Number(a) - Number(b));
});

/** The season of the History tab: the requested one if it is finished, otherwise the latest. */
export async function resolveHistorySeason(requested: string): Promise<HistorySeasonId> {
  const seasons = await getHistorySeasons();
  return seasons.includes(requested) ? requested : seasons.at(-1)!;
}

/** History saved by `End season`; null for season 1, a running season or a failed read. */
export const getStoredHistory = cache(
  async (season: HistorySeasonId): Promise<StoredHistory | null> => {
    await connection();
    try {
      const data = await readHistoryData(seasonIdOf(season));
      return data ? storedHistorySchema.parse(data) : null;
    } catch (error) {
      console.error("getStoredHistory failed", error);
      return null;
    }
  },
);

/**
 * Riders of a season: the current one with the edits of Teams > Riders, a closed one as saved in
 * its History, otherwise (season 1) as in its riders.json.
 */
export async function getSeasonRiders(season: SeasonId, fileRiders: RiderRaw[]) {
  if (season === CURRENT_SEASON_ID) return readEditedRiders(fileRiders);
  const stored = await getStoredHistory(season.replace("season-", ""));
  return stored?.roster ?? fileRiders;
}
