import { z } from "zod";

import { sportPath } from "@/lib/paths";
import { CLUB_BY_REF, RIDERS, SUPERCUP_DEFINITION } from "@/sports/speedway/data/season";
import { scoreOf as scoreOfMatch } from "@/sports/speedway/sim/match-summary";
import { computeRiderStats, isFinished } from "@/sports/speedway/sim/stats";
import { parseSuperCupFixtureId } from "@/sports/speedway/sim/supercup/fixtures";
import { getSuperCupRuntime } from "@/sports/speedway/sim/supercup/runtime";
import type { FixtureWithTeams } from "@/sports/speedway/types/fixtures";
import { leagueRiderSchema, type LeagueRiderWithSkills } from "@/sports/speedway/types/league";
import type { SuperCupPlace } from "@/sports/speedway/sim/supercup/field";
import type { CupFixturesView, CupPairView, CupRoundBlock, CupTeamView } from "./cup";
import { mapRawRiderToLeagueRider, skillsOf } from "./league";

export type SuperCupFieldRow = SuperCupPlace & {
  number: number;
  club: { name: string; subName: string; color: string } | null;
};

export type SuperCupFieldView = {
  rows: SuperCupFieldRow[];
  complete: boolean;
  missing: string[];
};

export async function getSuperCupFieldView(): Promise<SuperCupFieldView> {
  const { field } = await getSuperCupRuntime();
  return {
    complete: field.complete,
    missing: field.missing,
    rows: field.places.map((place, i) => {
      const club = place.clubId ? CLUB_BY_REF.get(place.clubId) : undefined;
      return {
        ...place,
        number: i + 1,
        club: club ? { name: club.name, subName: club.subName, color: club.color } : null,
      };
    }),
  };
}

function teamView(clubId: string | null): CupTeamView | null {
  const club = clubId ? CLUB_BY_REF.get(clubId) : undefined;
  return club
    ? {
        clubId: club.id,
        name: club.name,
        subName: club.subName,
        color: club.color,
        icon: club.icon,
      }
    : null;
}

const scoreOf = (
  matches: Awaited<ReturnType<typeof getSuperCupRuntime>>["matches"],
  id: string,
) => {
  const match = matches[id];
  if (!match || !isFinished(match)) return null;
  const score = scoreOfMatch(match);
  return { home: score.home, away: score.away };
};

/** The bracket in the shape of the Cup fixtures view: one block per round. */
export async function getSuperCupFixturesView(): Promise<CupFixturesView> {
  const { field, bracket, matches } = await getSuperCupRuntime();
  const short = (id: string) => CLUB_BY_REF.get(id)!.short;

  const rounds = bracket.rounds.map((round, roundIndex): CupRoundBlock => {
    const pairs = round.pairs.map((pair): CupPairView => ({
      number: pair.number,
      state: pair.result?.state ?? "pending",
      aggregate:
        pair.first && pair.second && pair.result && pair.result.state !== "pending"
          ? `${short(pair.first)} ${pair.result.totals.first} : ${pair.result.totals.second} ${short(pair.second)}`
          : null,
      legs: pair.fixtureIds.map((id, leg) => {
        const clubs = bracket.participants.get(id);
        return {
          id,
          leg: leg + 1,
          home: teamView(clubs?.homeId ?? null),
          away: teamView(clubs?.awayId ?? null),
          score: scoreOf(matches, id),
          href: clubs ? sportPath("speedway", `matches/${id}`) : null,
        };
      }),
    }));

    const waiting =
      roundIndex === 0 && !field.complete
        ? `Waiting for: ${field.missing.join(", ") || "more qualified clubs"}`
        : null;
    return {
      id: round.id,
      label: round.label,
      blocked: waiting,
      groups: [{ id: round.id, title: "", subtitle: "", pairs }],
    };
  });

  const next = rounds.find((round) =>
    round.groups[0]!.pairs.some((pair) =>
      pair.legs.some((leg) => leg.href !== null && leg.score === null),
    ),
  );
  return { rounds, nextRound: next ? { id: next.id, label: next.label } : null };
}

/** A SuperCup match as the match page needs it. Null until the pair is known. No calendar yet. */
export async function getSuperCupFixture(id: string): Promise<FixtureWithTeams | null> {
  const parsed = parseSuperCupFixtureId(id);
  if (!parsed) return null;

  const { bracket, matches } = await getSuperCupRuntime();
  const clubs = bracket.participants.get(id);
  if (!clubs) return null;

  const ref = (clubId: string) => {
    const { name, subName, short, color } = CLUB_BY_REF.get(clubId)!;
    return { id: clubId, name, subName, short, color };
  };
  const score = scoreOf(matches, id);
  return {
    id,
    competitionId: SUPERCUP_DEFINITION.id,
    matchday: parsed.roundNumber,
    date: "",
    time: "",
    homeId: clubs.homeId,
    awayId: clubs.awayId,
    stadium: CLUB_BY_REF.get(clubs.homeId)!.stadium.name,
    homeScore: score?.home ?? null,
    awayScore: score?.away ?? null,
    home: ref(clubs.homeId),
    away: ref(clubs.awayId),
  };
}

/** Riders of the clubs in the field, with numbers from the SuperCup matches only. */
export async function getSuperCupStatsView(): Promise<LeagueRiderWithSkills[]> {
  const { field, matches } = await getSuperCupRuntime();
  const clubs = new Set(field.places.map((place) => place.clubId));
  const stats = computeRiderStats(matches, (f) => f.competitionId === SUPERCUP_DEFINITION.id);

  const raws = RIDERS.filter((rider) => clubs.has(CLUB_BY_REF.get(rider.clubId)?.id ?? ""));
  const riders = z
    .array(leagueRiderSchema)
    .parse(raws.map((raw) => mapRawRiderToLeagueRider(raw, stats.get(raw.id))));
  return riders.map((rider, i) => ({ ...rider, skills: skillsOf(raws[i]!) }));
}
