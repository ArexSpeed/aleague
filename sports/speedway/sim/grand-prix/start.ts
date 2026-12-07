import { createRng, ENGINE_VERSION, rollWeather } from "@/sports/speedway/engine/v1";
import type { GrandPrixDefinition } from "@/sports/speedway/types/grand-prix";
import type { StoredTournament } from "@/sports/speedway/types/individual";
import type { IndividualFormat } from "@/sports/speedway/sim/individual/format";
import { assignStartNumbers } from "@/sports/speedway/sim/individual/tournament";

export function newGrandPrixStoredTournament(
  def: GrandPrixDefinition,
  division: string,
  stage: "gpe" | "gp",
  round: number,
  riderIds: readonly string[],
  format: IndividualFormat,
  attempt = 0,
  luck = 1,
): StoredTournament {
  if (riderIds.length !== def.ridersPerRound)
    throw new Error(`Expected ${def.ridersPerRound} riders, got ${riderIds.length}`);
  if (new Set(riderIds).size !== riderIds.length) throw new Error("Duplicate rider");
  const base = `${def.seed}-${stage}-${division}${stage === "gp" ? `-r${round}` : ""}`;
  const seed = attempt === 0 ? base : `${base}:${attempt}`;
  return {
    seed,
    engine: ENGINE_VERSION,
    luck,
    weather: rollWeather(createRng(`${seed}:weather`)),
    startOrder: assignStartNumbers(
      [...riderIds],
      seed,
    ),
    heats: [],
  };
}
