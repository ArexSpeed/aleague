import type { TeamEventDefinition, TeamEventFormatId } from "../../types/team-event";
import { TEAM_EVENT_TAGS } from "./ids";

/** Nations in one match of a format. */
export const TEAMS_BY_FORMAT: Record<TeamEventFormatId, number> = {
  "four-team": 4,
  "pairs-6": 6,
  "pairs-8": 8,
  "regio-4team": 4,
};

/** Checks nation-events.json against the real nations. Throws on start, like the cup does. */
export function assertTeamEventDefinitions(
  definitions: readonly TeamEventDefinition[],
  nationCodes: readonly string[],
) {
  const errors: string[] = [];
  const allCodes = [...nationCodes].sort().join();

  for (const tag of TEAM_EVENT_TAGS) {
    const count = definitions.filter((def) => def.id === tag).length;
    if (count !== 1) errors.push(`${tag}: defined ${count} times, expected once`);
  }

  for (const def of definitions) {
    const fail = (message: string) => errors.push(`${def.id}: ${message}`);

    if (def.juniors !== (def.id.includes("-junior-") ? "only" : "none")) {
      fail(`juniors "${def.juniors}" does not match the competition`);
    }
    if ([...def.seedOrder].sort().join() !== allCodes) {
      fail("seedOrder must list every nation exactly once");
    }
    if (!nationCodes.includes(def.host)) fail(`unknown host "${def.host}"`);

    const size = TEAMS_BY_FORMAT[def.matchFormat];
    const earlier = new Set<string>();
    const seeds: number[] = [];
    const taken = new Set<string>();

    for (const stage of def.stages) {
      if (earlier.has(stage.id)) fail(`stage "${stage.id}" is listed twice`);
      const slots = "seeds" in stage ? stage.seeds.length : stage.qualifiers.length;
      if (slots !== size) fail(`${stage.id}: ${def.matchFormat} needs ${size} teams, got ${slots}`);

      if ("seeds" in stage) {
        seeds.push(...stage.seeds);
      } else {
        for (const { stage: from, place } of stage.qualifiers) {
          if (!earlier.has(from)) fail(`${stage.id}: "${from}" is not an earlier stage`);
          if (place > size) fail(`${stage.id}: place ${place} does not exist`);
          const key = `${from}:${place}`;
          if (taken.has(key)) fail(`${stage.id}: ${key} qualifies twice`);
          taken.add(key);
        }
      }
      earlier.add(stage.id);
    }

    const expected = nationCodes.map((_, i) => i + 1).join();
    if (seeds.sort((a, b) => a - b).join() !== expected) {
      fail("every seed must start in exactly one seeded stage");
    }
  }

  if (errors.length > 0) throw new Error(`nation-events.json: ${errors.join("; ")}`);
}
