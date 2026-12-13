import { CLUB_BY_REF } from "../data/season";
import { loadTournament } from "../sim/tournament/load";
import type { TournamentDef, TournamentRoundDef } from "../types/tournaments";
import type {
  ThirdPlacedViewItem,
  TournamentGroupClubView,
  TournamentViewData,
} from "./tournaments";

const clubFields = (clubId: string) => {
  const club = CLUB_BY_REF.get(clubId)!;
  return {
    clubId,
    name: club.name.split(" ")[0]!,
    subName: club.subName,
    short: club.short,
    color: club.color,
    icon: club.icon,
  };
};

/** One round of a simulated tournament: finished matches in their result order, the others by ranking. */
export async function tournamentRoundView(
  def: TournamentDef,
  activeRound: TournamentRoundDef,
): Promise<TournamentViewData | null> {
  const state = await loadTournament(def.competition.replace("tournaments-", ""));
  if (!state) return null;
  const round = state.rounds.find((item) => item.def.id === activeRound.id)!;

  const groups = round.groups.map((group) => {
    const order = group.standings?.map((row) => row.clubId) ?? group.clubIds;
    const clubs = Array.from({ length: activeRound.groupSize }, (_, i): TournamentGroupClubView => {
      const clubId = order?.[i];
      const points = group.standings?.[i]?.points ?? null;
      const wildcard = activeRound.wildcard && i === activeRound.wildcard.groupRank - 1;
      return {
        slot: i + 1,
        ...(clubId
          ? clubFields(clubId)
          : { clubId: null, name: `Qualifier ${i + 1}`, color: "transparent" }),
        points,
        rank: i + 1,
        // "Q" only once the result is known; a wildcard only once the whole round is finished.
        advancing:
          points !== null &&
          (i < activeRound.advancePerGroup || round.wildcards.includes(clubId!)),
        wildcardEligible: Boolean(wildcard && points !== null && !round.advancing),
      };
    });
    return {
      groupNumber: group.number,
      groupLabel: activeRound.groupCount === 1 ? "Final" : `Group ${group.number}`,
      ...(group.clubIds ? { matchId: group.fixtureId } : {}),
      clubs,
    };
  });

  let thirdPlacedRanking: ThirdPlacedViewItem[] | undefined;
  if (activeRound.wildcard) {
    const played = new Set(round.thirds.map((row) => row.group));
    const waiting = round.groups.filter((group) => !played.has(group.number));
    thirdPlacedRanking = [
      ...round.thirds.map((row, i) => ({
        ...clubFields(row.clubId),
        rank: i + 1,
        groupNumber: row.group,
        points: row.points,
        wildcard: round.wildcards.includes(row.clubId),
      })),
      ...waiting.map((group, i) => ({
        clubId: null,
        name: `3rd place Gr. ${group.number}`,
        rank: round.thirds.length + i + 1,
        groupNumber: group.number,
        points: null,
        wildcard: false,
      })),
    ];
  }

  const waitingForRound = round.groups.every((group) => !group.clubIds);
  const note = waitingForRound
    ? "This round waits for the results of the previous one."
    : state.temporary
      ? "Drawn from the temporary seeding: the leagues are not finished."
      : undefined;

  return {
    def,
    activeRound,
    rounds: def.rounds,
    groups,
    ...(thirdPlacedRanking ? { thirdPlacedRanking } : {}),
    rankingStatus: "resolved",
    ...(note ? { pendingReason: note } : {}),
  };
}
