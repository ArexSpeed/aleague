import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import { changeRegioRider } from "../regio/lineup";
import { simLuck } from "../sim-config";
import type { MatchAdapter } from "../team-event/adapter";
import { removeStoredTeamEvent } from "../team-event/store";
import { parseTournamentFixtureId } from "./ids";
import { loadTournament } from "./load";
import { newStoredTournamentMatch, tournamentEventFixture, tournamentHost } from "./setup";

/** A club tournament match: clubs from the draw, later rounds from the results of the previous one. */
export async function tournamentAdapter(fixtureId: string): Promise<MatchAdapter> {
  const parsed = parseTournamentFixtureId(fixtureId);
  const state = parsed ? await loadTournament(parsed.competition) : null;
  const roundIndex = state?.rounds.findIndex((round) => round.def.id === parsed!.round) ?? -1;
  const group = state?.rounds[roundIndex]?.groups.find((item) => item.fixtureId === fixtureId);
  if (!state || !group) throw new Error(`Unknown match ${fixtureId}`);

  return {
    heatsTotal: getEventFormat(state.matchFormat).heats.length,
    setupFixture: (stored) =>
      tournamentEventFixture(state.def, fixtureId, tournamentHost(stored.nations, state.ranking)),
    create: async (attempt) => {
      if (!group.clubIds) {
        throw new Error("The clubs of this match are not known yet: finish the previous round");
      }
      return newStoredTournamentMatch({
        fixtureId,
        matchFormat: state.matchFormat,
        attempt,
        luck: simLuck(),
        clubIds: group.clubIds,
      });
    },
    guard: async () => {
      const later = state.rounds.slice(roundIndex + 1).flatMap((round) => round.groups);
      if (later.some((item) => item.stored && item.stored.heats.length > 0)) {
        return { ok: false, error: "Cannot change this match: the next round has started" };
      }
      // Later matches that are only saved (squads picked) are dropped, their clubs may change.
      for (const item of later) {
        if (item.stored) await removeStoredTeamEvent(item.fixtureId, false);
      }
      return null;
    },
    // Open squads: the Regio rules with no junior requirement.
    changeRider: (stored, team, slot, riderId) =>
      changeRegioRider({
        stored,
        team,
        slot,
        riderId,
        starters: getEventFormat(state.matchFormat).startersPerTeam,
        rules: { minJuniorsAmongRiders: 0, reserveMustBeJunior: false },
      }),
  };
}
