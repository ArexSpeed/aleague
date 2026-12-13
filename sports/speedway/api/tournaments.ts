import { z } from "zod";
import { CLUB_BY_REF, RIDERS, TOURNAMENT_BY_ID } from "../data/season";
import {
  computeRiderStats,
  isTournamentsFixture,
  tournamentsTag,
} from "../sim/stats";
import { leagueRiderSchema, type LeagueRiderWithSkills } from "../types/league";
import { mapRawRiderToLeagueRider, skillsOf } from "./league";
import { readMatches, type StoredMatch } from "../sim/results-store";
import { getDeterministicDefaultClubOrder, getTemporaryClubRanking } from "../sim/club-ranking";
import { drawGroups, generateTournamentFixtures } from "../sim/tournaments";
import type { TournamentDef, TournamentRoundDef } from "../types/tournaments";
import {
  rankTournamentsTable,
  type PlaceRange,
  type TournamentsTableRow,
} from "../sim/tournaments-table";
import { getRegioGroupClubIds } from "./regio";
import { loadRegioEvents } from "../sim/regio/load";
import { computeStatsOfEvents } from "../sim/team-event/stats";
import { loadTournament } from "../sim/tournament/load";
import { tournamentRoundView } from "./tournament-rounds";

export type TournamentGroupClubView = {
  slot: number;
  clubId: string | null;
  name: string;
  subName?: string;
  short?: string;
  color: string;
  icon?: string;
  points: number | null;
  rank: number | null;
  advancing: boolean;
  wildcardEligible?: boolean;
};

export type TournamentGroupView = {
  groupNumber: number;
  groupLabel: string;
  /** Set when the match can be opened (simulated tournaments with known clubs). */
  matchId?: string;
  clubs: TournamentGroupClubView[];
};

export type ThirdPlacedViewItem = {
  rank: number;
  clubId: string | null;
  name: string;
  subName?: string;
  color?: string;
  icon?: string;
  groupNumber: number;
  points: number | null;
  wildcard: boolean;
};

export type TournamentViewData = {
  def: TournamentDef;
  activeRound: TournamentRoundDef;
  rounds: readonly TournamentRoundDef[];
  groups: TournamentGroupView[];
  thirdPlacedRanking?: ThirdPlacedViewItem[];
  rankingStatus: "resolved" | "pending";
  pendingReason?: string;
};

export async function getTournamentData(
  competitionKey: string,
  roundId?: string,
  preview?: boolean,
): Promise<TournamentViewData | null> {
  const defId = `tournaments-${competitionKey}`;
  const def = TOURNAMENT_BY_ID.get(defId);
  if (!def) return null;

  const rounds = def.rounds;
  const activeRound = rounds.find((r) => r.id === roundId) ?? rounds[0]!;

  // A simulated tournament takes its groups from the played matches.
  if (def.matchFormat) return tournamentRoundView(def, activeRound);

  let matches: Record<string, StoredMatch> = {};
  try {
    matches = await readMatches();
  } catch {
    matches = {};
  }
  const manualList =
    preview || def.manualClubOrder
      ? (def.manualClubOrder ?? getDeterministicDefaultClubOrder())
      : undefined;
  const rankingResult = getTemporaryClubRanking({ matches, manualClubOrder: manualList });

  // If ranking is pending (leagues not finished yet and no manual override)
  if (rankingResult.status === "pending") {
    const allFixtures = generateTournamentFixtures(def);
    const roundFixtures = allFixtures.filter((f) => f.round === activeRound.id);

    const groups: TournamentGroupView[] = roundFixtures.map((f) => ({
      groupNumber: f.group,
      groupLabel: f.groupLabel,
      clubs: f.slots.map((s, idx) => ({
        slot: s.slot,
        clubId: null,
        name: s.name,
        color: "transparent",
        points: null,
        rank: idx + 1,
        advancing: idx < activeRound.advancePerGroup,
        wildcardEligible: activeRound.wildcard && idx === activeRound.wildcard.groupRank - 1,
      })),
    }));

    let thirdPlacedRanking: ThirdPlacedViewItem[] | undefined;
    if (def.competition === "tournaments-fours" && activeRound.id === "r1") {
      thirdPlacedRanking = Array.from({ length: 12 }, (_, i) => ({
        rank: i + 1,
        clubId: null,
        name: `3rd place Gr. ${i + 1}`,
        groupNumber: i + 1,
        points: null,
        wildcard: i < 8,
      }));
    }

    return {
      def,
      activeRound,
      rounds,
      groups,
      thirdPlacedRanking,
      rankingStatus: "pending",
      pendingReason:
        "Ligi nie zostały jeszcze zakończone. Grupy zostaną rozlosowane po wyłonieniu końcowej kolejności lig.",
    };
  }

  // Ranking is resolved!
  const clubs = rankingResult.clubs;
  const seed = def.seeds[activeRound.id] ?? `${def.competition}-${activeRound.id}`;

  // For Round 1: groups are drawn from full 48 clubs ranking
  if (activeRound.id === "r1") {
    const draws = drawGroups(clubs, activeRound, seed);
    const groups: TournamentGroupView[] = draws.map((g) => ({
      groupNumber: g.groupNumber,
      groupLabel: `Group ${g.groupNumber}`,
      clubs: g.clubIds.map((clubId, idx) => {
        const club = CLUB_BY_REF.get(clubId);
        return {
          slot: idx + 1,
          clubId,
          name: club ? club.name.split(" ")[0]! : clubId,
          subName: club?.subName,
          short: club?.short,
          color: club?.color ?? "#888888",
          icon: club?.icon,
          points: null,
          rank: idx + 1,
          advancing: idx < activeRound.advancePerGroup,
          wildcardEligible: activeRound.wildcard && idx === activeRound.wildcard.groupRank - 1,
        };
      }),
    }));

    let thirdPlacedRanking: ThirdPlacedViewItem[] | undefined;
    if (def.competition === "tournaments-fours") {
      thirdPlacedRanking = groups.map((g, idx) => {
        const thirdClub = g.clubs[2];
        return {
          rank: idx + 1,
          clubId: thirdClub?.clubId ?? null,
          name: thirdClub?.name ?? `3rd place Gr. ${g.groupNumber}`,
          subName: thirdClub?.subName,
          color: thirdClub?.color,
          icon: thirdClub?.icon,
          groupNumber: g.groupNumber,
          points: null,
          wildcard: idx < 8,
        };
      });
    }

    return {
      def,
      activeRound,
      rounds,
      groups,
      thirdPlacedRanking,
      rankingStatus: "resolved",
    };
  }

  // For later rounds (r2, sf, final), prior round matches are not simulated yet
  const allFixtures = generateTournamentFixtures(def);
  const roundFixtures = allFixtures.filter((f) => f.round === activeRound.id);

  const groups: TournamentGroupView[] = roundFixtures.map((f) => ({
    groupNumber: f.group,
    groupLabel: f.groupLabel,
    clubs: f.slots.map((s, idx) => ({
      slot: s.slot,
      clubId: null,
      name: s.name,
      color: "transparent",
      points: null,
      rank: idx + 1,
      advancing: idx < activeRound.advancePerGroup,
      wildcardEligible: false,
    })),
  }));

  return {
    def,
    activeRound,
    rounds,
    groups,
    rankingStatus: "resolved",
    pendingReason:
      "Runda oczekuje na rozegranie meczów i wyłonienie awansujących z poprzedniej rundy.",
  };
}

/**
 * Riders with at least one heat in the matches of the chosen tournament (tag tournaments-<competition>),
 * in the shape the league Stats tab uses. No match yet = empty list.
 */
async function loadMatches(): Promise<Record<string, StoredMatch>> {
  try {
    return await readMatches();
  } catch {
    return {};
  }
}

function toRiders(
  raws: typeof RIDERS,
  stats: ReturnType<typeof computeRiderStats>,
): LeagueRiderWithSkills[] {
  const riders = z
    .array(leagueRiderSchema)
    .parse(raws.map((raw) => mapRawRiderToLeagueRider(raw, stats.get(raw.id))));
  return riders.map((rider, index) => ({ ...rider, skills: skillsOf(raws[index]!) }));
}

/**
 * Riders with at least one heat in the matches of the chosen tournament (tag tournaments-<competition>),
 * in the shape the league Stats tab uses. No match yet = empty list.
 */
export async function getTournamentsStatsView(
  competition: string,
  group = "all",
): Promise<LeagueRiderWithSkills[]> {
  // Regio matches have four clubs and live in their own records.
  const events =
    competition === "regio"
      ? await loadRegioEvents()
      : (await loadTournament(competition))?.events;
  const stats = events
    ? computeStatsOfEvents(events)
    : computeRiderStats(await loadMatches(), isTournamentsFixture(tournamentsTag(competition)));
  // Regio only: riders of the clubs of the chosen group ("all" = no filtering).
  const groupClubs = competition === "regio" ? await getRegioGroupClubIds(group) : null;
  return toRiders(
    RIDERS.filter(
      (rider) =>
        stats.has(rider.id) && (!groupClubs || groupClubs.has(CLUB_BY_REF.get(rider.clubId)!.id)),
    ),
    stats,
  );
}

/** Squad of one club with its Regio statistics; zeros before the first match. */
export async function getTournamentsClubRiders(clubId: string): Promise<LeagueRiderWithSkills[]> {
  const stats = computeStatsOfEvents(await loadRegioEvents());
  return toRiders(
    RIDERS.filter((rider) => CLUB_BY_REF.get(rider.clubId)?.id === clubId),
    stats,
  );
}

/** Club shown in the aside when none is selected: the top seed. */
export async function getTournamentsDefaultClubId(): Promise<string | undefined> {
  return getDeterministicDefaultClubOrder()[0];
}

export type TournamentsTableViewRow = TournamentsTableRow & {
  clubId: string;
  name: string;
  subName?: string | undefined;
  icon: string;
  color: string;
  /** Label of the round the club is in now ("Round 2", "Final"). */
  stage: string;
  games: number;
  points: number;
};
export type TournamentsTableView = { blocked: string | null; rows: TournamentsTableViewRow[] };

/**
 * All clubs of a tournament in their current order. Places come from the rounds: advancing clubs fight for
 * the top places of the next round, the others get the places below it; the final decides 1..N.
 * Null for Regio (no structure yet).
 */
export async function getTournamentsTableView(
  competition: string,
): Promise<TournamentsTableView | null> {
  const def = TOURNAMENT_BY_ID.get(tournamentsTag(competition));
  if (!def) return null;

  const [matches, views, simulated] = await Promise.all([
    loadMatches(),
    Promise.all(def.rounds.map((round) => getTournamentData(competition, round.id))),
    loadTournament(competition),
  ]);

  const ranking = getTemporaryClubRanking({ matches, manualClubOrder: def.manualClubOrder });
  const order =
    simulated?.ranking ??
    (ranking.status === "resolved" ? ranking.clubs : getDeterministicDefaultClubOrder());
  const temporary = simulated ? simulated.temporary : ranking.status === "pending";

  const sizes = def.rounds.map((round) => round.groupCount * round.groupSize);
  const last = def.rounds.length - 1;
  const rounds = views.map((view) => (view ? view.groups.flatMap((group) => group.clubs) : []));
  // A round counts as played when every club of it has points.
  const played = rounds.map(
    (clubs) => clubs.length > 0 && clubs.every((club) => club.points !== null),
  );

  const inputs = order.map((clubId, seed) => {
    let range: PlaceRange | null = null;
    let round = 0;
    let games = 0;
    let points = 0;

    for (const [i, clubs] of rounds.entries()) {
      const row = clubs.find((club) => club.clubId === clubId);
      if (!row) continue;

      round = i;
      games += row.points === null ? 0 : 1;
      points += row.points ?? 0;

      if (!played[i]) {
        range = i === 0 ? null : { from: 1, to: sizes[i]! };
      } else if (i === last) {
        range = { from: row.rank ?? 1, to: row.rank ?? 1 };
      } else if (row.advancing) {
        range = { from: 1, to: sizes[i + 1]! };
        round = i + 1;
      } else {
        range = { from: sizes[i + 1]! + 1, to: sizes[i]! };
      }
    }
    return { clubId, seed, range, games, points, round };
  });

  const rows = rankTournamentsTable(inputs).map((row): TournamentsTableViewRow => {
    const club = CLUB_BY_REF.get(row.clubId)!;
    return {
      ...row,
      stage: def.rounds[row.round]!.label,
      name: club.name,
      subName: club.subName,
      icon: club.icon,
      color: club.color,
    };
  });

  return {
    blocked: temporary ? "Order by temporary seeding until the leagues are finished" : null,
    rows,
  };
}
