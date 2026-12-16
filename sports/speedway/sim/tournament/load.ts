import { connection } from "next/server";

import { TOURNAMENT_BY_ID } from "@/sports/speedway/data/season";
import { readSummaries } from "../results-store";
import { getStoredTeamEvents } from "../team-event/store";
import { tournamentRanking } from "./ranking";
import { resolveTournamentRounds, tournamentFixtureIds } from "./rounds";

/** State of a simulated club tournament ("fours"); null when the tournament has no match format yet. */
export async function loadTournament(competition: string) {
  const def = TOURNAMENT_BY_ID.get(`tournaments-${competition}`);
  if (!def?.matchFormat) return null;

  await connection();
  const [events, matches] = await Promise.all([
    getStoredTeamEvents(tournamentFixtureIds(def)),
    readSummaries().catch(() => ({})),
  ]);
  const { clubs, temporary } = tournamentRanking(def, matches, events);

  return {
    def,
    matchFormat: def.matchFormat,
    ranking: clubs,
    temporary,
    events,
    rounds: resolveTournamentRounds(def, clubs, events),
  };
}
