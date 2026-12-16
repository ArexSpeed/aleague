import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const PAGE = 1000;
/** `--season season-2` exports another season; the default is season 1. */
const seasonArg = process.argv.indexOf("--season");
const SEASON = seasonArg >= 0 ? process.argv[seasonArg + 1] : "season-1";
if (!SEASON) throw new Error("--season needs a value, e.g. --season season-1");

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

  const db = createClient(url, key, { db: { schema: "aleague" }, auth: { persistSession: false } });
  const rows: { fixture_id: string; attempt: number; data: unknown }[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("speedway_sim_matches")
      .select("fixture_id, attempt, data")
      .eq("season_id", SEASON)
      .order("fixture_id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE) break;
  }

  mkdirSync(`backups/${SEASON}`, { recursive: true });
  writeFileSync(`backups/${SEASON}/matches.json`, JSON.stringify(rows));
  console.log(`Saved ${rows.length} rows, ${rows.filter((r) => r.data).length} with data`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
