import { connection } from "next/server";

import { REGIO_DEFINITION, REGIO_FIXTURES } from "@/sports/speedway/data/season";
import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import { getStoredTeamEvents } from "../team-event/store";
import type { RegioMatchResult } from "./match-result";
import { toRegioResult } from "./results";

/** Started Regio matches by fixture id. Waits for the request, so results are never frozen into a page. */
export async function loadRegioEvents() {
  await connection();
  return getStoredTeamEvents(REGIO_FIXTURES.map((fixture) => fixture.id));
}

/** Every finished Regio match. */
export async function loadRegioResults(): Promise<RegioMatchResult[]> {
  const stored = await loadRegioEvents();
  const heatsTotal = getEventFormat(REGIO_DEFINITION.matchFormat).heats.length;

  return REGIO_FIXTURES.flatMap((fixture) => {
    const match = stored.get(fixture.id);
    const result = match ? toRegioResult(fixture, match, heatsTotal) : null;
    return result ? [result] : [];
  });
}
