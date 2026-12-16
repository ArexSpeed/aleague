import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";

import { CURRENT_SEASON_ID } from "../sports/speedway/data/seasons";
import { summarizeMatch } from "../sports/speedway/sim/match-summary";
import type { StoredMatch } from "../sports/speedway/sim/results-store";

/**
 * Fills the `summary` column of matches that were saved before it existed, and fixes summaries that
 * differ from the match (for example after SUMMARY_VERSION changes). Safe to run again.
 * Run with the same environment as export-season.ts: pnpm dlx tsx scripts/backfill-summary.ts [--verify]
 * `--verify` only compares and writes nothing; it fails when any summary is missing or different.
 * Reads every match once (about 14 MB for season 1).
 */

const TABLE = "speedway_sim_matches";
const seasonArg = process.argv.indexOf("--season");
const SEASON = seasonArg >= 0 ? process.argv[seasonArg + 1] : CURRENT_SEASON_ID;
if (!SEASON) throw new Error("--season needs a value, e.g. --season season-1");
/** Records that are not two-sided matches (see results-store.ts). */
const RECORD_PREFIXES = ["individual-", "squad-", "event-"];
const PAGE = 200;
const PARALLEL = 20;

async function main() {
  const verify = process.argv.includes("--verify");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  const db = createClient(url, key, { db: { schema: "aleague" }, auth: { persistSession: false } });
  const counts = { checked: 0, upToDate: 0, written: 0, different: 0, skipped: 0 };

  for (let from = 0; ; from += PAGE) {
    // Membership and order do not depend on `summary`, so writing while paging skips nothing.
    const { data: rows, error } = await db
      .from(TABLE)
      .select("fixture_id, data, summary")
      .eq("season_id", SEASON)
      .not("data", "is", null)
      .not("fixture_id", "like", `${RECORD_PREFIXES[0]}%`)
      .not("fixture_id", "like", `${RECORD_PREFIXES[1]}%`)
      .not("fixture_id", "like", `${RECORD_PREFIXES[2]}%`)
      .order("fixture_id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);

    const todo: { id: string; summary: ReturnType<typeof summarizeMatch> }[] = [];
    for (const row of rows) {
      counts.checked++;
      const match = row.data as StoredMatch;
      if (!Array.isArray(match?.heats)) {
        counts.skipped++;
        continue;
      }
      const summary = summarizeMatch(match);
      if (isDeepStrictEqual(row.summary, summary)) counts.upToDate++;
      else if (verify) {
        counts.different++;
        console.log(`differs: ${row.fixture_id}`);
      } else todo.push({ id: row.fixture_id as string, summary });
    }

    for (let i = 0; i < todo.length; i += PARALLEL) {
      await Promise.all(
        todo.slice(i, i + PARALLEL).map(async ({ id, summary }) => {
          const { error: updateError } = await db
            .from(TABLE)
            .update({ summary })
            .eq("season_id", SEASON)
            .eq("fixture_id", id);
          if (updateError) throw new Error(`${id}: ${updateError.message}`);
          counts.written++;
        }),
      );
    }
    if (rows.length < PAGE) break;
  }

  console.log(counts);
  if (verify && counts.different > 0) {
    console.error(`${counts.different} summaries are missing or different: run without --verify`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
