import { z } from "zod";

import { riderSchema } from "../../data/schema";
import { storedRiderSchema } from "../../types/roster-edit";
import type { SeasonArchive } from "../archive/types";
import type { StoredMatch } from "../results-store";

/** A row of speedway_sim_matches as exported by scripts/export-season.ts. */
export type SeasonRow = { fixture_id: string; data: StoredMatch | null };

/** JSON files of one season (SEASON_FILES[seasonId] has this shape). */
export type HistorySeasonFiles = {
  clubs: unknown;
  competitions: unknown;
  fixtures: unknown[];
  grandPrix: unknown;
  individual: unknown;
  nationGames: unknown[];
  nations: unknown;
  riders: unknown;
};

export type HistoryInput = {
  seasonId: string;
  files: HistorySeasonFiles;
  archive: SeasonArchive;
  rows: SeasonRow[];
};

/**
 * Riders of the season with the edits saved in Teams > Riders (`roster-<season>-<id>` rows):
 * changed skills, transfers and new riders. The files alone do not know about them.
 */
export function ridersWithEdits(riders: unknown, seasonId: string, rows: SeasonRow[]) {
  const byId = new Map(
    z
      .array(riderSchema)
      .parse(riders)
      .map((rider) => [rider.id, rider]),
  );
  const prefix = `roster-${seasonId}-`;
  for (const row of rows) {
    if (!row.fixture_id.startsWith(prefix)) continue;
    const parsed = storedRiderSchema.safeParse(row.data);
    if (!parsed.success) continue;
    const id = row.fixture_id.slice(prefix.length);
    const edit = parsed.data;
    const base = byId.get(id);
    byId.set(id, {
      id,
      firstName: edit.firstName,
      lastName: edit.lastName,
      age: edit.age,
      strength: edit.strength,
      technique: edit.technique,
      fighting: edit.fighting,
      reflex: edit.reflex,
      condition: edit.condition,
      nation: edit.nation,
      clubId: edit.clubId,
      form: base?.form ?? 100,
      club: base?.club ?? "",
    });
  }
  return [...byId.values()];
}
