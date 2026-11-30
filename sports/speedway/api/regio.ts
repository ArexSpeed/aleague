import regionsJson from "@/sports/speedway/data/season-1/regions.json";
import { CLUB_BY_REF, REGIO_DEFINITION, REGIO_FIXTURES, REGIO_GROUPS } from "../data/season";
import { getDeterministicDefaultClubOrder } from "../sim/club-ranking";
import { regioFinalWinner, resolveRegioFinal } from "../sim/regio/final";
import type { RegioMatchResult } from "../sim/regio/match-result";
import { rankRegioGroup, type RegioTableRow } from "../sim/regio/table";
import type { RegioFixture, RegioGroup } from "../types/regio";

const REGION_NAME = new Map(regionsJson.map((region) => [region.id, region.name]));

export type RegioRoundOption = {
  /** r1-r6 or "final". */
  id: string;
  /** "Round 1", "Final". */
  label: string;
  /** "R1", "Final": the text of the round button. */
  short: string;
};

export type RegioGroupOption = {
  /** "all" or the group number 1-8, as in the URL. */
  value: string;
  label: string;
  /** Region of the group, shown as a tooltip. */
  title?: string;
};

export type RegioClubView = {
  /** Position in the match: 0 = host, 1-3 = guests. */
  position: number;
  /** Number of the club inside its group (1-6). Null in the final until the group table fills it. */
  number: number | null;
  clubId: string | null;
  name: string;
  subName?: string | undefined;
  short?: string | undefined;
  color: string;
  icon?: string | undefined;
};

export type RegioMatchView = {
  id: string;
  group: number;
  regionName: string;
  roundLabel: string;
  clubs: RegioClubView[];
};

export type RegioFixturesView = {
  rounds: RegioRoundOption[];
  activeRound: RegioRoundOption;
  matches: RegioMatchView[];
  note?: string;
};

export type RegioTableViewRow = {
  place: number;
  clubId: string;
  /** Number of the club inside its group (1-6). */
  number: number;
  name: string;
  subName?: string | undefined;
  color: string;
  icon?: string | undefined;
  games: number;
  matchPoints: number;
  heatPoints: number;
  /** Place in the final (the best clubs of the group). */
  qualifies: boolean;
};

export type RegioGroupTableView = {
  group: number;
  regionName: string;
  /** Group matches played and in total. */
  played: number;
  total: number;
  rows: RegioTableViewRow[];
};

export type RegioTableView = {
  groups: RegioGroupTableView[];
  /** Clubs that reach the final; the cut-off line goes after this place. */
  finalSize: number;
};

const ORDINALS = ["1st", "2nd", "3rd", "4th"];

/**
 * Finished Regio matches with their heats. No source yet: the simulation of four-team matches (task 8)
 * will fill this from the stored matches. Until then every table is at its start and every final is a placeholder.
 */
async function loadRegioResults(): Promise<RegioMatchResult[]> {
  return [];
}

type GroupState = {
  table: RegioTableRow[];
  played: number;
  total: number;
};

/** Table of one group from its finished group matches. Before any match it follows the club numbers. */
function groupState(group: RegioGroup, results: readonly RegioMatchResult[]): GroupState {
  const matches = results.filter(
    (match) => match.group === group.number && match.round !== REGIO_DEFINITION.final.id,
  );
  // Temporary club ranking (Elo comes later): it breaks the last ties once matches are played.
  const ranking = new Map(getDeterministicDefaultClubOrder().map((id, i) => [id, i]));
  const table = rankRegioGroup(
    group.clubIds.map((clubId, i) => ({
      clubId,
      order: matches.length === 0 ? i : (ranking.get(clubId) ?? Number.MAX_SAFE_INTEGER),
    })),
    matches,
  );
  return { table, played: matches.length, total: REGIO_DEFINITION.rounds.length };
}

function roundOptions(): RegioRoundOption[] {
  return [
    ...REGIO_DEFINITION.rounds.map((round, i) => ({
      id: round.id,
      label: round.label,
      short: `R${i + 1}`,
    })),
    {
      id: REGIO_DEFINITION.final.id,
      label: REGIO_DEFINITION.final.label,
      short: REGIO_DEFINITION.final.label,
    },
  ];
}

/** Options of the group filter (All and the 8 groups), shared by Fixtures, Table and Stats. */
export async function getRegioGroupOptions(): Promise<RegioGroupOption[]> {
  return [
    { value: "all", label: "All" },
    ...REGIO_GROUPS.map((group) => ({
      value: String(group.number),
      label: String(group.number),
      title: REGION_NAME.get(group.regionId) ?? group.regionId,
    })),
  ];
}

/** Ids of the clubs of one group, or null for "all" (no filtering). */
export async function getRegioGroupClubIds(group: string): Promise<Set<string> | null> {
  if (group === "all") return null;
  const found = REGIO_GROUPS.find((item) => String(item.number) === group);
  return new Set(found?.clubIds ?? []);
}

/** A final gets its clubs from the group table once the group is finished; before that it stays a placeholder. */
function withFinalists(fixture: RegioFixture, results: readonly RegioMatchResult[]): RegioFixture {
  if (fixture.round !== REGIO_DEFINITION.final.id) return fixture;
  const group = REGIO_GROUPS.find((item) => item.number === fixture.group)!;
  const { table, played, total } = groupState(group, results);
  const final = resolveRegioFinal(table, played, total, REGIO_DEFINITION.final.size);
  if (final.status === "pending") return fixture;
  const [host = null, g1 = null, g2 = null, g3 = null] = final.participants;
  return { ...fixture, participants: [host, g1, g2, g3] };
}

function toMatchView(fixture: RegioFixture, roundLabel: string): RegioMatchView {
  const group = REGIO_GROUPS.find((item) => item.number === fixture.group)!;

  const clubs = fixture.participants.map((clubId, position): RegioClubView => {
    const club = clubId ? CLUB_BY_REF.get(clubId) : undefined;
    if (!club) {
      return {
        position,
        number: null,
        clubId: null,
        name: `${ORDINALS[position]} in the table`,
        color: "transparent",
      };
    }
    return {
      position,
      number: group.clubIds.indexOf(club.id) + 1,
      clubId: club.id,
      name: club.name.split(" ")[0] ?? club.name,
      subName: club.subName,
      short: club.short,
      color: club.color,
      icon: club.icon,
    };
  });

  return {
    id: fixture.id,
    group: fixture.group,
    regionName: REGION_NAME.get(group.regionId) ?? group.regionId,
    roundLabel,
    clubs,
  };
}

/**
 * Four-team matches of one round (R1-R6 or Final) for all groups or one group.
 * An unknown round falls back to R1.
 */
export async function getRegioFixturesView(
  roundId: string,
  group: string,
): Promise<RegioFixturesView> {
  const rounds = roundOptions();
  const activeRound = rounds.find((round) => round.id === roundId) ?? rounds[0]!;

  const results = await loadRegioResults();
  const matches = REGIO_FIXTURES.filter(
    (fixture) =>
      fixture.round === activeRound.id && (group === "all" || String(fixture.group) === group),
  )
    .sort((a, b) => a.group - b.group)
    .map((fixture) => toMatchView(withFinalists(fixture, results), activeRound.label));

  return {
    rounds,
    activeRound,
    matches,
    ...(activeRound.id === REGIO_DEFINITION.final.id
      ? { note: "Finalists come from the group tables after round 6. The first club hosts." }
      : {}),
  };
}

/** Group tables for All or one group. A finished group shows the cut-off line after the finalists. */
export async function getRegioTableView(group: string): Promise<RegioTableView> {
  const results = await loadRegioResults();
  const groups = REGIO_GROUPS.filter(
    (item) => group === "all" || String(item.number) === group,
  ).map((item): RegioGroupTableView => {
    const { table, played, total } = groupState(item, results);
    return {
      group: item.number,
      regionName: REGION_NAME.get(item.regionId) ?? item.regionId,
      played,
      total,
      rows: table.map((row): RegioTableViewRow => {
        const club = CLUB_BY_REF.get(row.clubId)!;
        return {
          place: row.place,
          clubId: club.id,
          number: item.clubIds.indexOf(club.id) + 1,
          name: club.name.split(" ")[0] ?? club.name,
          subName: club.subName,
          color: club.color,
          icon: club.icon,
          games: row.games,
          matchPoints: row.matchPoints,
          heatPoints: row.heatPoints,
          qualifies: row.place <= REGIO_DEFINITION.final.size,
        };
      }),
    };
  });
  return { groups, finalSize: REGIO_DEFINITION.final.size };
}

export type RegioWinner = { group: number; clubId: string | null };

/** The winners of the 8 finals, null where the final is not played. Input for the SuperCup. */
export async function getRegioWinners(): Promise<RegioWinner[]> {
  const results = await loadRegioResults();
  return REGIO_GROUPS.map((group) => ({
    group: group.number,
    clubId: regioFinalWinner(
      results.find(
        (match) => match.group === group.number && match.round === REGIO_DEFINITION.final.id,
      ),
    ),
  }));
}
