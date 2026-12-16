import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { riderSchema } from "../sports/speedway/data/schema";
import { SEASON_FILES, type SeasonId } from "../sports/speedway/data/seasons";
import { JUNIOR_MAX_AGE, overall } from "../sports/speedway/engine/v1/squad";
import { NATIONAL_SQUAD_SIZE, squadRecordId } from "../sports/speedway/sim/national-squad";
import { carrySquad } from "../sports/speedway/sim/season-change/squads";
import { squadKindSchema, storedSquadSchema } from "../sports/speedway/types/national-squad";

/**
 * Step 5.5: copies the SAVED national squads of one season to the next (default season-1 -> season-2).
 * Riders who cannot play there any more are replaced by the best eligible ones. Nations without a saved
 * squad are left alone (automatic pick). A squad already saved for the new season is never overwritten.
 *   pnpm dlx tsx --env-file=.env.local scripts/carry-squads.ts            preview, writes NOTHING
 *   pnpm dlx tsx --env-file=.env.local scripts/carry-squads.ts --write    saves the squads
 */
const TABLE = "speedway_sim_matches";
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1]! : fallback;
};
const FROM = arg("--from", "season-1");
const TO = arg("--to", "season-2");
const WRITE = process.argv.includes("--write");

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  const files = SEASON_FILES[TO as SeasonId];
  if (!files) throw new Error(`Season "${TO}" is not registered in data/seasons.ts`);

  // Riders of the NEW season: their ages and skills decide who can still play.
  const candidates = z
    .array(riderSchema)
    .parse(files.riders)
    .flatMap((rider) =>
      rider.nation
        ? [{ id: rider.id, nation: rider.nation, age: rider.age, rating: overall(rider) }]
        : [],
    );

  const db = createClient(url, key, { db: { schema: "aleague" }, auth: { persistSession: false } });
  const read = async (season: string, prefix: string) => {
    const { data, error } = await db
      .from(TABLE)
      .select("fixture_id, data")
      .eq("season_id", season)
      .like("fixture_id", `${prefix}%`);
    if (error) throw new Error(error.message);
    return data;
  };

  const old = await read(FROM, `squad-${FROM}-`);
  const existing = new Set((await read(TO, `squad-${TO}-`)).map((row) => row.fixture_id));
  const toWrite: { season_id: string; fixture_id: string; data: unknown }[] = [];
  let skipped = 0;
  let impossible = 0;

  for (const row of old.sort((a, b) => a.fixture_id.localeCompare(b.fixture_id))) {
    // Id: squad-<season>-<nation>-<kind>
    const [nation, kindRaw] = row.fixture_id.slice(`squad-${FROM}-`.length).split("-");
    const kind = squadKindSchema.safeParse(kindRaw);
    const saved = storedSquadSchema.safeParse(row.data);
    if (!nation || !kind.success || !saved.success) {
      console.log(`  ${row.fixture_id}: cannot read, skipped`);
      continue;
    }
    const id = squadRecordId(TO, nation, kind.data);
    if (existing.has(id)) {
      skipped++;
      console.log(`  ${nation} ${kind.data}: already saved for ${TO}, left as it is`);
      continue;
    }
    const carried = carrySquad(saved.data.riderIds, candidates, nation, kind.data, {
      size: NATIONAL_SQUAD_SIZE,
      juniorMaxAge: JUNIOR_MAX_AGE,
    });
    if (!carried) {
      impossible++;
      console.log(
        `  ${nation} ${kind.data}: fewer than ${NATIONAL_SQUAD_SIZE} eligible riders, skipped`,
      );
      continue;
    }
    console.log(`  ${nation} ${kind.data}: ${carried.kept} kept, ${carried.added} replaced`);
    toWrite.push({
      season_id: TO,
      fixture_id: id,
      data: { riderIds: carried.riderIds, savedAt: new Date().toISOString() },
    });
  }

  console.log(
    `\n${old.length} saved squads in ${FROM}: ${toWrite.length} to carry, ${skipped} already in ${TO}, ${impossible} impossible.`,
  );
  if (!WRITE) {
    console.log("Preview only. Add --write to save.");
    return;
  }
  if (toWrite.length > 0) {
    const { error } = await db.from(TABLE).upsert(toWrite, { onConflict: "season_id,fixture_id" });
    if (error) throw new Error(error.message);
  }
  console.log(`Saved ${toWrite.length} squads for ${TO}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
