import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";

import type { RiderRaw } from "@/sports/speedway/data/schema";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { CURRENT_SEASON_ID, type SeasonId } from "@/sports/speedway/data/seasons";
import { seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { readEditedRiders } from "@/sports/speedway/sim/roster-edits";
import { readClosedSeasons, readHistoryPart } from "@/sports/speedway/sim/season-store";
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

export type HistoryPart = "club" | "league" | "competitions" | "riders" | "roster";

/** Cache tag of one closed season; `End season` expires it. */
export const historyCacheTag = (season: HistorySeasonId) => `history-season-${season}`;

/**
 * Shared by all requests and server instances: a closed season does not change. It throws when
 * there is no data, so a failed read or a missing part is never cached.
 */
async function loadHistoryPart<K extends HistoryPart>(
  season: HistorySeasonId,
  part: K,
): Promise<StoredHistory[K]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(historyCacheTag(season));

  const data = await readHistoryPart(seasonIdOf(season), part);
  if (data === null) throw new Error(`No saved History "${part}" of season ${season}`);
  return storedHistorySchema.shape[part].parse(data) as StoredHistory[K];
}

const readPart = cache(async (season: HistorySeasonId, part: HistoryPart): Promise<unknown> => {
  // Season 1 is in the repo, it has nothing in the database.
  if (season === "1") return null;
  await connection();
  try {
    return await loadHistoryPart(season, part);
  } catch (error) {
    console.error("getHistoryPart failed", error);
    return null;
  }
});

/** One part of the History saved by `End season`; null for season 1, a running season or a failed read. */
export async function getHistoryPart<K extends HistoryPart>(
  season: HistorySeasonId,
  part: K,
): Promise<StoredHistory[K] | null> {
  return (await readPart(season, part)) as StoredHistory[K] | null;
}

/**
 * Riders of a season: the current one with the edits of Teams > Riders, a closed one as saved in
 * its History, otherwise (season 1) as in its riders.json.
 */
export async function getSeasonRiders(season: SeasonId, fileRiders: RiderRaw[]) {
  if (season === CURRENT_SEASON_ID) return readEditedRiders(fileRiders);
  return (await getHistoryPart(season.replace("season-", ""), "roster")) ?? fileRiders;
}
