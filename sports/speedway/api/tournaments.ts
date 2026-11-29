import { z } from "zod";
import { CLUB_BY_REF, RIDERS, TOURNAMENT_BY_ID } from "../data/season";
import { computeRiderStats, isTournamentsFixture, tournamentsTag } from "../sim/stats";
import { leagueRiderSchema, type LeagueRiderWithSkills } from "../types/league";
import { mapRawRiderToLeagueRider, skillsOf } from "./league";
import { readMatches, type StoredMatch } from "../sim/results-store";
import { getDeterministicDefaultClubOrder, getTemporaryClubRanking } from "../sim/club-ranking";
import { drawGroups, generateTournamentFixtures } from "../sim/tournaments";
import type { TournamentDef, TournamentRoundDef } from "../types/tournaments";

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
): Promise<TournamentViewData | { isRegio: true } | null> {
  if (competitionKey === "regio") {
    return { isRegio: true };
  }

  const defId = `tournaments-${competitionKey}`;
  const def = TOURNAMENT_BY_ID.get(defId);
  if (!def) return null;

  const rounds = def.rounds;
  const activeRound = rounds.find((r) => r.id === roundId) ?? rounds[0]!;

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
export async function getTournamentsStatsView(
  competition: string,
): Promise<LeagueRiderWithSkills[]> {
  let matches: Record<string, StoredMatch> = {};
  try {
    matches = await readMatches();
  } catch {
    matches = {};
  }

  const stats = computeRiderStats(matches, isTournamentsFixture(tournamentsTag(competition)));
  const raws = RIDERS.filter((rider) => stats.has(rider.id));
  const riders = z
    .array(leagueRiderSchema)
    .parse(raws.map((raw) => mapRawRiderToLeagueRider(raw, stats.get(raw.id))));
  return riders.map((rider, index) => ({ ...rider, skills: skillsOf(raws[index]!) }));
}

export type TournamentPathStatus = "tbd" | "pending" | "advanced" | "eliminated";

export type TournamentPathEntry = {
  roundId: string;
  roundLabel: string;
  /** Null until the club is placed in a group of this round. */
  groupLabel: string | null;
  slot: number | null;
  status: TournamentPathStatus;
};

export type TournamentsClubPanel = {
  club: {
    id: string;
    name: string;
    subName?: string | undefined;
    short: string;
    color: string;
    icon: string;
  };
  path: TournamentPathEntry[];
  riders: LeagueRiderWithSkills[];
};

/** Round by round: group, pot, and advance / out from the group data. Regio has no structure yet = empty path. */
async function getClubPath(
  competition: string,
  clubId: string,
  preview?: boolean,
): Promise<TournamentPathEntry[]> {
  const def = TOURNAMENT_BY_ID.get(tournamentsTag(competition));
  if (!def) return [];

  const views = await Promise.all(
    def.rounds.map((round) => getTournamentData(competition, round.id, preview)),
  );
  return def.rounds.map((round, index): TournamentPathEntry => {
    const view = views[index];
    const data = view && !("isRegio" in view) ? view : null;
    const group = data?.groups.find((g) => g.clubs.some((c) => c.clubId === clubId));
    const row = group?.clubs.find((c) => c.clubId === clubId);
    if (!group || !row) {
      return {
        roundId: round.id,
        roundLabel: round.label,
        groupLabel: null,
        slot: null,
        status: "tbd",
      };
    }
    // No points before the first match: pending. Then the advance flag decides.
    const status = row.points === null ? "pending" : row.advancing ? "advanced" : "eliminated";
    return {
      roundId: round.id,
      roundLabel: round.label,
      groupLabel: group.groupLabel,
      slot: row.slot,
      status,
    };
  });
}

/** Club in the context of one tournament: path (tab path) or riders with the tag's stats (tab riders). Null for an unknown club. */
export async function getTournamentsClubPanel(
  competition: string,
  clubRef: string,
  panel: "path" | "riders",
  preview?: boolean,
): Promise<TournamentsClubPanel | null> {
  const club = CLUB_BY_REF.get(clubRef);
  if (!club) return null;

  const [path, riders] = await Promise.all([
    panel === "path"
      ? getClubPath(competition, club.id, preview)
      : Promise.resolve([] as TournamentPathEntry[]),
    panel === "riders"
      ? getTournamentsStatsView(competition)
      : Promise.resolve([] as LeagueRiderWithSkills[]),
  ]);

  return {
    club: {
      id: club.id,
      name: club.name,
      subName: club.subName,
      short: club.short,
      color: club.color,
      icon: club.icon,
    },
    path,
    riders: riders.filter((rider) => rider.teamId === club.id),
  };
}
