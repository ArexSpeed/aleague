import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";

import {
  clubSchema,
  fixtureSchema,
  leagueSeasonSchema,
  riderSchema,
} from "../sports/speedway/data/schema";
import type { SeasonArchive } from "../sports/speedway/sim/archive/types";
import { planNextSeason, type PlanLeague } from "../sports/speedway/sim/season-change/plan";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1]! : fallback;
};
const WRITE = process.argv.includes("--write");
const FROM = path.join(process.cwd(), arg("--from", "sports/speedway/data/season-1"));
const TO = path.join(process.cwd(), arg("--to", "sports/speedway/data/season-2"));
const ARCHIVE = arg("--archive", "backups/season-1/archive.json");

const readText = (file: string) => readFileSync(path.join(FROM, file), "utf8");
const readJson = <T extends z.ZodType>(file: string, schema: T): z.infer<T> =>
  schema.parse(JSON.parse(readText(file)));

const archive = JSON.parse(readFileSync(ARCHIVE, "utf8")) as SeasonArchive;
const competitionsRaw = JSON.parse(readText("competitions.json")) as { competitions: unknown[] };
const season = leagueSeasonSchema.parse(competitionsRaw);
const clubs = readJson("clubs.json", z.array(clubSchema));
const riders = readJson("riders.json", z.array(riderSchema));

const leagues: PlanLeague[] = season.competitions.map((league) => {
  const regular = league.stages[0]!;
  return {
    id: league.id,
    level: league.level,
    groups: regular.type === "double-round-robin" ? regular.groups : [],
  };
});

const plan = planNextSeason({
  archive,
  leagues,
  movement: season.movement,
  clubs,
  riders,
  progressionSeed: "season-2:progression",
  juniorMaxAge: JUNIOR_MAX_AGE,
});

const nameOf = new Map(clubs.map((club) => [club.id, club.fullName]));
const levelOf = new Map(leagues.map((league) => [league.id, league.level]));
console.log(`\n== 5.1 Promotions and relegations (${archive.seasonId}) ==`);
for (const move of plan.moves) {
  const up = levelOf.get(move.to)! < levelOf.get(move.from)!;
  console.log(
    `${up ? "UP  " : "DOWN"} ${move.clubId} ${nameOf.get(move.clubId)} (place ${move.place}): ${move.from} -> ${move.to}`,
  );
}
for (const league of leagues) {
  const before = clubs.filter((c) => c.leagueId === league.id).length;
  const after = plan.clubs.filter((c) => c.leagueId === league.id).length;
  console.log(`  ${league.id.padEnd(12)} ${before} -> ${after}`);
}

console.log("\n== 5.2 Age and skills ==");
const before = new Map(riders.map((rider) => [rider.id, rider]));
const skills = ["strength", "technique", "fighting", "reflex", "condition"] as const;
const changeOf = (age: number) =>
  plan.riders
    .filter((rider) => before.get(rider.id)!.age === age)
    .flatMap((rider) => skills.map((skill) => rider[skill] - before.get(rider.id)![skill]));
for (const [label, ages] of [
  ["up to 23", [...Array(8).keys()].map((i) => 16 + i)],
  ["24-32", [...Array(9).keys()].map((i) => 24 + i)],
  ["33+", [33, 34, 35, 36, 37, 38, 39, 40]],
] as const) {
  const deltas = ages.flatMap(changeOf);
  if (deltas.length === 0) continue;
  const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  console.log(
    `  ${label.padEnd(9)} changes ${Math.min(...deltas)}..${Math.max(...deltas)}, mean ${mean.toFixed(2)} (${deltas.length / skills.length} riders)`,
  );
}
const juniors = (list: { age: number }[]) => list.filter((r) => r.age <= 21).length;
console.log(`  juniors (age <= 21): ${juniors(riders)} -> ${juniors(plan.riders)}`);
const squads = new Map<string, { age: number }[]>();
for (const rider of plan.riders) {
  squads.set(rider.clubId, [...(squads.get(rider.clubId) ?? []), rider]);
}
const fewJuniors = [...squads].filter(([, list]) => juniors(list) < 3);
console.log(
  `  clubs with fewer than 3 juniors: ${fewJuniors.map(([id, list]) => `${id} (${juniors(list)})`).join(", ") || "none"}`,
);

console.log("\n== 5.3 Carried over ==");
const riderName = new Map(riders.map((r) => [r.id, `${r.firstName} ${r.lastName}`]));
const ageNext = new Map(plan.riders.map((r) => [r.id, r.age]));
for (const division of ["junior", "open"] as const) {
  const top = plan.carryOver.grandPrixTop[division];
  console.log(
    `  GP ${division} previous top: ${top.map((id) => `${riderName.get(id)} (${ageNext.get(id)})`).join(", ")}`,
  );
}
for (const id of plan.carryOver.grandPrixDropped) {
  console.log(
    `  GP junior: ${riderName.get(id)} is ${ageNext.get(id)} in season 2, over ${JUNIOR_MAX_AGE}: left out, the GPE fills his place`,
  );
}
console.log(
  `  SuperCup defender: ${plan.carryOver.superCupDefender} ${nameOf.get(plan.carryOver.superCupDefender)}`,
);
console.log(`  Club ranking (first 8): ${plan.clubRanking.slice(0, 8).join(" ")}`);

console.log("\n== 5.4 Groups ==");
for (const league of leagues.filter((l) => l.groups.length > 1)) {
  for (const group of league.groups) {
    const members = plan.clubs.filter((c) => c.leagueId === league.id && c.group === group.id);
    console.log(
      `  ${league.id} ${group.id} (${members.length}): ${members.map((c) => c.id).join(" ")}`,
    );
  }
}

if (!WRITE) {
  console.log("\nPreview only. Add --write to write data/season-2/.");
  process.exit(0);
}

mkdirSync(TO, { recursive: true });
const FILES = [
  "regions.json",
  "nations.json",
  "match-formats.json",
  "nation-events.json",
  "nation-games.json",
  "competitions.json",
];
for (const file of FILES) copyFileSync(path.join(FROM, file), path.join(TO, file));

function copyWith(file: string, replacements: [string, string][]) {
  let text = readText(file);
  for (const [from, to] of replacements) {
    if (!text.includes(from)) throw new Error(`${file}: "${from}" not found`);
    text = text.split(from).join(to);
  }
  writeFileSync(path.join(TO, file), text);
}

copyWith("cup.json", [['"seed": "cup-s1"', '"seed": "cup-s2"']]);
copyWith("individual.json", [['"seed": "individual-s1"', '"seed": "individual-s2"']]);
copyWith("regio.json", [["regio-2026-numbers", "regio-2027-numbers"]]);
copyWith("tournaments.json", [
  ["fours-2026-", "fours-2027-"],
  ["pairs-2026-", "pairs-2027-"],
]);
copyWith("supercup.json", [
  ['"defender": null', `"defender": "${plan.carryOver.superCupDefender}"`],
]);
copyWith("grand-prix.json", [
  ['"seed": "gp-s1"', '"seed": "gp-s2"'],
  [
    '"previousTop": { "junior": [], "open": [] }',
    `"previousTop": ${JSON.stringify(plan.carryOver.grandPrixTop)}`,
  ],
]);

const lines = (items: unknown[]) =>
  `[\n${items.map((item) => `  ${JSON.stringify(item)}`).join(",\n")}\n]\n`;
writeFileSync(path.join(TO, "clubs.json"), lines(plan.clubs));
writeFileSync(path.join(TO, "riders.json"), lines(plan.riders));

const index = readFileSync(path.join(FROM, "index.ts"), "utf8").replace(
  "season1Files",
  "season2Files",
);
writeFileSync(path.join(TO, "index.ts"), index);

if (!existsSync(path.join(TO, "fixtures.json"))) {
  const previous = z.array(fixtureSchema).parse(JSON.parse(readText("fixtures.json")));
  writeFileSync(
    path.join(TO, "fixtures.json"),
    lines(previous.filter((f) => f.competitionId.startsWith("nation-"))),
  );
}
console.log(
  `\nWritten to ${path.relative(process.cwd(), TO)}. Next: build-fixtures.ts --dir ${path.relative(process.cwd(), TO)}`,
);
