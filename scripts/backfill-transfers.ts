import { createClient } from "@supabase/supabase-js";

import { SEASON_FILES, type SeasonFiles } from "../sports/speedway/data/seasons";
import { ridersWithEdits, type SeasonRow } from "../sports/speedway/sim/season-end/input";
import { diffTransfers } from "../sports/speedway/sim/transfers/rules";

/**
 * Fills `speedway_transfers` with the transfers made before the table existed: in every season, the
 * riders whose club saved in Teams > Riders differs from the club in the season's files.
 * Without --write it only prints what it found. Safe to run again.
 * pnpm dlx tsx --env-file=.env.local scripts/backfill-transfers.ts [--write]
 */
async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, key, { db: { schema: "aleague" }, auth: { persistSession: false } });

  const files: Record<string, SeasonFiles> = { ...SEASON_FILES };
  const { data: seasons, error } = await db.from("speedway_seasons").select("season_id, files");
  if (error) throw new Error(error.message);
  for (const season of seasons) {
    if ((season.files as Partial<SeasonFiles> | null)?.riders) {
      files[season.season_id as string] = season.files as SeasonFiles;
    }
  }

  for (const [seasonId, season] of Object.entries(files)) {
    const { data: rows, error: rowsError } = await db
      .from("speedway_sim_matches")
      .select("fixture_id, data")
      .eq("season_id", seasonId)
      .like("fixture_id", `roster-${seasonId}-%`)
      .order("fixture_id");
    if (rowsError) throw new Error(rowsError.message);

    const clubs = season.clubs as unknown as { id: string; short: string }[];
    const ids = new Map(
      clubs.flatMap((c): [string, string][] => [
        [c.short, c.id],
        [c.id, c.id],
      ]),
    );
    const moves = diffTransfers(
      season.riders as unknown as { id: string; clubId: string }[],
      ridersWithEdits(season.riders, seasonId, rows as SeasonRow[]),
      (ref) => ids.get(ref) ?? "",
    );

    console.log(`${seasonId}: ${moves.length} transfers`);
    for (const move of moves)
      console.log(`  ${move.riderId}: ${move.from || "FA"} -> ${move.to || "FA"}`);

    if (moves.length && process.argv.includes("--write")) {
      const { error: writeError } = await db.from("speedway_transfers").upsert(
        moves.map((m) => ({
          season_id: seasonId,
          rider_id: m.riderId,
          from_club: m.from,
          to_club: m.to,
        })),
        { onConflict: "season_id,rider_id", ignoreDuplicates: true },
      );
      if (writeError) throw new Error(writeError.message);
      console.log("  saved");
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
