import {
  GRAND_PRIX_DEFINITION,
  INDIVIDUAL_DEFINITION,
  NATIONS,
} from "@/sports/speedway/data/season";
import { grandPrixFieldSchema } from "@/sports/speedway/types/grand-prix";
import {
  cycleRecordSchema,
  INDIVIDUAL_DIVISIONS,
  storedTournamentSchema,
  type IndividualDivision,
  type StoredTournament,
  type TournamentResult,
} from "@/sports/speedway/types/individual";

import { cycleTable } from "../individual/cycle";
import { tournamentsOf } from "../individual/definition";
import { individualFixtureId } from "../individual/fixtures";
import { tournamentResult } from "../individual/result";
import { gpFieldId, gpRoundId, roundsOf } from "../grand-prix/ids";
import { grandPrixTable } from "../grand-prix/table";
import type { Built } from "./events";
import type { ArchiveIndividualRow, ArchiveMedal, ArchivePlace } from "./types";

/**
 * Archive of the individual competitions: country cycles (nation x junior / open) and the Grand Prix.
 * Pure. `records` = rows of speedway_sim_matches that are not matches, by id (`individual-...`).
 * The GPE only picks the Grand Prix riders, so it has no places of its own.
 */

export type IndividualInput = { records: Record<string, unknown> };

const resultOf = (stored: StoredTournament, country: boolean): TournamentResult | null =>
  stored.result ?? (country ? tournamentResult(stored, INDIVIDUAL_DEFINITION) : null);

const mapOf = (result: TournamentResult, pick: (s: TournamentResult["standings"][number]) => number) =>
  new Map(result.standings.map((row) => [row.riderId, pick(row)]));

function tournament(records: Record<string, unknown>, id: string, country: boolean) {
  const parsed = storedTournamentSchema.safeParse(records[id]);
  if (!parsed.success) return null;
  const result = resultOf(parsed.data, country);
  return result ? { stored: parsed.data, result } : null;
}

function medals(competitionId: string, places: ArchivePlace[]): ArchiveMedal[] {
  return places
    .filter((p) => p.place <= 3)
    .map((p) => ({
      competitionId,
      place: p.place as 1 | 2 | 3,
      teamId: p.teamId,
      riderIds: [p.teamId],
    }));
}

function countryCycle(
  records: Record<string, unknown>,
  nation: string,
  division: IndividualDivision,
): Built | null {
  const code = nation.toLowerCase();
  const id = `${INDIVIDUAL_DEFINITION.id}-${code}-${division}`;
  const cycle = cycleRecordSchema.safeParse(records[`${id}-cycle`]);
  if (!cycle.success) return null;

  const count = tournamentsOf(INDIVIDUAL_DEFINITION, division);
  const rounds = Array.from({ length: count }, (_, i) =>
    tournament(records, individualFixtureId(INDIVIDUAL_DEFINITION.id, code, division, i + 1), true),
  );
  const finished = rounds.map((round) => (round?.result.complete ? round : null));
  const rows = cycleTable(
    cycle.data.riderIds,
    finished.map((round) => (round ? mapOf(round.result, (s) => s.total) : null)),
    finished.map((round) => (round ? mapOf(round.result, (s) => s.place) : null)),
  );
  const complete = finished.every((round) => round !== null);
  const places = complete ? rows.map((row) => ({ place: row.rank, teamId: row.riderId })) : [];
  return {
    competition: {
      id,
      name: `Cycle ${nation} ${division}`,
      kind: "individual-cycle",
      scope: "rider",
      complete,
      places,
      individualTable: rows.map(
        (row): ArchiveIndividualRow => ({
          pos: row.rank,
          riderId: row.riderId,
          points: row.total,
          wins: row.wins,
          perRound: row.perTournament,
          places: row.places,
        }),
      ),
      riderStats: [],
    },
    medals: medals(id, places),
  };
}

function grandPrix(records: Record<string, unknown>, division: IndividualDivision): Built | null {
  const field = grandPrixFieldSchema.safeParse(records[gpFieldId(division)]);
  if (!field.success) return null;

  const count = roundsOf(GRAND_PRIX_DEFINITION, division);
  const rounds = Array.from({ length: count }, (_, i) =>
    tournament(records, gpRoundId(division, i + 1), false),
  );
  const finished = rounds.map((round) => (round?.result.complete ? round : null));
  const rows = grandPrixTable(
    field.data.entrants.map((entrant) => entrant.riderId),
    finished.map((round) => (round ? mapOf(round.result, (s) => s.place) : null)),
    GRAND_PRIX_DEFINITION.roundPoints,
  );
  const complete = finished.every((round) => round !== null);
  const places = complete ? rows.map((row) => ({ place: row.rank, teamId: row.riderId })) : [];
  const id = `individual-gp-${division}`;
  return {
    competition: {
      id,
      name: `Grand Prix ${division}`,
      kind: "grand-prix",
      scope: "rider",
      complete,
      places,
      individualTable: rows.map(
        (row): ArchiveIndividualRow => ({
          pos: row.rank,
          riderId: row.riderId,
          points: row.total,
          wins: row.wins,
          perRound: row.perRound,
          places: row.places,
        }),
      ),
      riderStats: [],
    },
    medals: medals(id, places),
  };
}

export function buildIndividualCompetitions(input: IndividualInput): Built[] {
  const { records } = input;
  return [
    ...INDIVIDUAL_DIVISIONS.flatMap((division) =>
      NATIONS.flatMap((nation) => countryCycle(records, nation.code, division) ?? []),
    ),
    ...GRAND_PRIX_DEFINITION.divisions.flatMap((division) => grandPrix(records, division) ?? []),
  ];
}
