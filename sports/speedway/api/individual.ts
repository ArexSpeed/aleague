import { CLUB_BY_REF, INDIVIDUAL_DEFINITION, NATIONS, RIDERS } from "@/sports/speedway/data/season";
import type { Surface, Weather } from "@/sports/speedway/engine/v1";
import { cycleTable, type CycleRow } from "@/sports/speedway/sim/individual/cycle";
import {
  cyclePrefix,
  cycleRecordId,
  cycleRidersProblems,
  isCycleLocked,
} from "@/sports/speedway/sim/individual/cycle-record";
import { helmetOfGate, INDIVIDUAL_16 } from "@/sports/speedway/sim/individual/format";
import { heatShort, heatTitle, sourceLabel } from "@/sports/speedway/sim/individual/labels";
import {
  heatLineup,
  nextHeatNumber,
  tournamentProgress,
} from "@/sports/speedway/sim/individual/play";
import { selectRiders } from "@/sports/speedway/sim/individual/select";
import {
  individualFixtureId,
  parseIndividualFixtureId,
} from "@/sports/speedway/sim/individual/fixtures";
import { newStoredTournament } from "@/sports/speedway/sim/individual/start";
import { tournamentResult } from "@/sports/speedway/sim/individual/result";
import {
  getRow,
  getRows,
  readSummaries,
  readRecordsByPrefix,
  removeMatch,
  saveRecord,
  saveRecords,
} from "@/sports/speedway/sim/results-store";
import { simLuck } from "@/sports/speedway/sim/sim-config";
import { computeRiderStats } from "@/sports/speedway/sim/stats";
import {
  cycleRecordSchema,
  storedTournamentSchema,
  type CycleRecord,
  type IndividualDivision,
  type StoredTournament,
  type IndividualStage,
  type TournamentStanding,
} from "@/sports/speedway/types/individual";
import { divisionPool, tournamentsOf } from "@/sports/speedway/sim/individual/definition";
import type { Helmet } from "@/sports/speedway/types/match";

const DEFINITION = INDIVIDUAL_DEFINITION;
const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
const riderName = (rider: { firstName: string; lastName: string }) =>
  `${rider.firstName} ${rider.lastName}`;

export type IndividualRiderView = {
  id: string;
  name: string;
  age: number;
  nation: { code: string; name: string };
  club: { id: string; name: string };
  skills: {
    strength: number;
    technique: number;
    fighting: number;
    reflex: number;
    condition: number;
  };
};

export type IndividualCycleView = {
  riders: IndividualRiderView[];
  /** false = a preview from the current season average, nothing is stored yet. */
  stored: boolean;
  /** true = the first heat was ridden, the riders can no longer change. */
  locked: boolean;
  manual: boolean;
};

export type IndividualTableRow = CycleRow & { name: string };

export type IndividualTableView = {
  cycle: IndividualCycleView;
  rows: IndividualTableRow[];
  /** Tournaments (T1..Tn) with at least one heat ridden. */
  played: number[];
  /** Page ids of T1..Tn. */
  tournamentIds: string[];
};

const toNameOrId = (id: string) => {
  const rider = RIDER_BY_ID.get(id);
  return rider ? riderName(rider) : id;
};

export const toView = (riderIds: readonly string[]): IndividualRiderView[] =>
  riderIds.map((id) => {
    const rider = RIDER_BY_ID.get(id);
    if (!rider) throw new Error(`Unknown rider ${id}`);
    const code = rider.nation ?? "";
    const nation = NATIONS.find((item) => item.code === code);
    const club = CLUB_BY_REF.get(rider.clubId);
    return {
      id,
      name: riderName(rider),
      age: rider.age,
      nation: { code, name: nation?.name ?? code },
      club: { id: club?.id ?? rider.clubId, name: club?.fullName ?? rider.club },
      skills: {
        strength: rider.strength,
        technique: rider.technique,
        fighting: rider.fighting,
        reflex: rider.reflex,
        condition: rider.condition,
      },
    };
  });

/** Season average points per heat from the league matches (the selection ranking). */
async function seasonAverages() {
  const stats = computeRiderStats(await readSummaries());
  return new Map([...stats].map(([id, s]) => [id, { heats: s.heats, avgHeat: s.avgHeat }]));
}

async function pick(
  country: string,
  division: IndividualDivision,
  override?: readonly string[],
  stats?: Awaited<ReturnType<typeof seasonAverages>>,
) {
  return selectRiders({
    riders: RIDERS,
    country,
    division,
    stats: stats ?? (await seasonAverages()),
    selection: DEFINITION.selection,
    count: DEFINITION.ridersPerTournament,
    override: override ?? DEFINITION.override[`${country.toLowerCase()}-${division}`],
  });
}

type CycleData = { record: CycleRecord | null; tournaments: Map<number, StoredTournament> };

async function readCycleData(country: string, division: IndividualDivision): Promise<CycleData> {
  const raw = await readRecordsByPrefix(cyclePrefix(DEFINITION.id, country, division));
  const cycleId = cycleRecordId(DEFINITION.id, country, division);
  const recordRaw = raw.get(cycleId);
  const tournaments = new Map<number, StoredTournament>();
  for (let n = 1; n <= tournamentsOf(DEFINITION, division); n++) {
    const data = raw.get(individualFixtureId(DEFINITION.id, country, division, n));
    if (data) tournaments.set(n, storedTournamentSchema.parse(data));
  }
  return { record: recordRaw ? cycleRecordSchema.parse(recordRaw) : null, tournaments };
}

/** The riders of a cycle: the stored ones, otherwise a preview from the season average. */
export async function getIndividualCycle(
  country: string,
  division: IndividualDivision,
): Promise<IndividualCycleView> {
  const { record, tournaments } = await readCycleData(country, division);
  const locked = isCycleLocked([...tournaments.values()]);
  if (record)
    return { riders: toView(record.riderIds), stored: true, locked, manual: record.manual };
  return { riders: toView(await pick(country, division)), stored: false, locked, manual: false };
}

/**
 * Freezes the cycle's riders (the automatic pick). Called when the first tournament starts.
 * Does nothing when the cycle is already stored.
 */
export async function ensureCycle(
  country: string,
  division: IndividualDivision,
): Promise<CycleRecord> {
  const { record } = await readCycleData(country, division);
  if (record) return record;
  const created: CycleRecord = {
    riderIds: await pick(country, division),
    selectedAt: new Date().toISOString(),
    manual: false,
  };
  await saveRecord(cycleRecordId(DEFINITION.id, country, division), created);
  return created;
}

/**
 * `ensureCycle` for many nations at once (Simulate round): one read of the cycle records,
 * one read of the season and one write, however many cycles are missing.
 */
export async function ensureCycles(
  countries: string[],
  division: IndividualDivision,
): Promise<Map<string, CycleRecord>> {
  const idOf = (country: string) => cycleRecordId(DEFINITION.id, country, division);
  const rows = await getRows(countries.map(idOf));
  const cycles = new Map<string, CycleRecord>();
  const missing: string[] = [];
  for (const country of countries) {
    const data = rows.get(idOf(country))?.data;
    if (data) cycles.set(country, cycleRecordSchema.parse(data));
    else missing.push(country);
  }
  if (!missing.length) return cycles;

  const stats = await seasonAverages();
  for (const country of missing) {
    const override = DEFINITION.override[`${country}-${division}`];
    cycles.set(country, {
      riderIds: await pick(country, division, override, stats),
      selectedAt: new Date().toISOString(),
      manual: false,
    });
  }
  await saveRecords(missing.map((country) => ({ id: idOf(country), data: cycles.get(country)! })));
  return cycles;
}

/** Hand-picked riders. Allowed only until the first heat; returns the problems, empty = saved. */
export async function saveCycleRiders(
  country: string,
  division: IndividualDivision,
  riderIds: readonly string[],
): Promise<string[]> {
  const nation = NATIONS.find((item) => item.code.toLowerCase() === country.toLowerCase());
  if (!nation) return [`Unknown country ${country}`];

  const { tournaments } = await readCycleData(country, division);
  if (isCycleLocked([...tournaments.values()]))
    return ["The cycle has started, the riders are locked"];

  const problems = cycleRidersProblems(
    riderIds,
    RIDERS,
    nation.code,
    division,
    DEFINITION.ridersPerTournament,
  );
  if (problems.length) return problems;

  const record: CycleRecord = {
    riderIds: [...riderIds],
    selectedAt: new Date().toISOString(),
    manual: true,
  };
  await saveRecord(cycleRecordId(DEFINITION.id, country, division), record);
  return [];
}

/** Cycle table: tournament points of T1..Tn and the total. */
export async function getIndividualTable(
  country: string,
  division: IndividualDivision,
): Promise<IndividualTableView> {
  const { record, tournaments } = await readCycleData(country, division);
  const locked = isCycleLocked([...tournaments.values()]);
  const riderIds = record?.riderIds ?? (await pick(country, division));

  const results = Array.from({ length: tournamentsOf(DEFINITION, division) }, (_, i) => {
    const tournament = tournaments.get(i + 1);
    if (!tournament || tournament.heats.length === 0) return null;
    return tournament.result ?? tournamentResult(tournament, DEFINITION);
  });
  const perTournament = results.map((result) =>
    result ? new Map(result.standings.map((row) => [row.riderId, row.total])) : null,
  );
  // Places count only once the tournament is finished, before that they are a projection.
  const places = results.map((result) =>
    result?.complete ? new Map(result.standings.map((row) => [row.riderId, row.place])) : null,
  );

  const rows = cycleTable(riderIds, perTournament, places).map((row) => ({
    ...row,
    name: toNameOrId(row.riderId),
  }));

  return {
    cycle: {
      riders: toView(riderIds),
      stored: Boolean(record),
      locked,
      manual: record?.manual ?? false,
    },
    rows,
    played: perTournament.flatMap((points, i) => (points ? [i + 1] : [])),
    tournamentIds: results.map((_, i) =>
      individualFixtureId(DEFINITION.id, country.toLowerCase(), division, i + 1),
    ),
  };
}

export type IndividualTournamentStatus = "not-started" | "in-progress" | "finished";

export type IndividualTournamentView = {
  id: string;
  tournament: number;
  status: IndividualTournamentStatus;
  /** Heats ridden so far, of `heatsTotal` (20 regular + semi-final + final). */
  heatsPlayed: number;
  heatsTotal: number;
  /** Winner of the final, once the tournament is finished. */
  winner: string | null;
  /** The best four of the classification so far (a projection until the tournament is finished). */
  leaders: { name: string; total: number }[];
};

/** T1..Tn of one cycle with their state. */
export async function getIndividualFixtures(
  country: string,
  division: IndividualDivision,
): Promise<IndividualTournamentView[]> {
  const { tournaments } = await readCycleData(country, division);
  const heatsTotal = INDIVIDUAL_16.heatsTotal;
  return Array.from({ length: tournamentsOf(DEFINITION, division) }, (_, i) => {
    const tournament = tournaments.get(i + 1);
    const heatsPlayed = tournament?.heats.length ?? 0;
    const standings =
      tournament && heatsPlayed > 0
        ? (tournament.result ?? tournamentResult(tournament, DEFINITION)).standings
        : [];
    return {
      id: individualFixtureId(DEFINITION.id, country.toLowerCase(), division, i + 1),
      tournament: i + 1,
      status:
        heatsPlayed === 0 ? "not-started" : heatsPlayed >= heatsTotal ? "finished" : "in-progress",
      heatsPlayed,
      heatsTotal,
      winner: heatsPlayed >= heatsTotal ? toNameOrId(standings[0]!.riderId) : null,
      leaders: standings
        .slice(0, 4)
        .map((row) => ({ name: toNameOrId(row.riderId), total: row.total })),
    };
  });
}

/** The first round some nation has not finished in this division; null when every cycle is over. */
export async function getNextIndividualRound(division: IndividualDivision): Promise<number | null> {
  const records = await readRecordsByPrefix(`${DEFINITION.id}-`);
  for (let n = 1; n <= tournamentsOf(DEFINITION, division); n++) {
    const open = NATIONS.some((nation) => {
      const id = individualFixtureId(DEFINITION.id, nation.code.toLowerCase(), division, n);
      const data = records.get(id);
      return (
        !data || storedTournamentSchema.parse(data).heats.length < INDIVIDUAL_16.heatsTotal
      );
    });
    if (open) return n;
  }
  return null;
}

export type IndividualPoolRider = IndividualRiderView & { heats: number; avgHeat: number };

/** Everybody who may ride the cycle (nation x division) with the season average, best first. */
export async function getIndividualPool(
  country: string,
  division: IndividualDivision,
): Promise<IndividualPoolRider[]> {
  const stats = await seasonAverages();
  return divisionPool(RIDERS, country, division)
    .map((rider) => ({
      ...toView([rider.id])[0]!,
      heats: stats.get(rider.id)?.heats ?? 0,
      avgHeat: stats.get(rider.id)?.avgHeat ?? 0,
    }))
    .sort((a, b) => b.avgHeat - a.avgHeat || a.name.localeCompare(b.name));
}

/** Back to the automatic pick: drops the stored riders. Allowed only until the first heat. */
export async function resetCycleRiders(
  country: string,
  division: IndividualDivision,
): Promise<string[]> {
  const { tournaments } = await readCycleData(country, division);
  if (isCycleLocked([...tournaments.values()]))
    return ["The cycle has started, the riders are locked"];
  await removeMatch(cycleRecordId(DEFINITION.id, country, division), false);
  return [];
}

// --- Tournament page -------------------------------------------------------------------------

export type TournamentPerson = {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  skills: IndividualRiderView["skills"];
};

export type TournamentRiderView = TournamentPerson & { startNumber: number };

export type TournamentHeatRiderView = {
  /** 1-4 = A-D. */
  gate: number;
  helmet: Helmet;
  /** null = not known yet (the final before the semi-final is ridden, a projection before heat 20). */
  riderId: string | null;
  firstName: string;
  lastName: string;
  startNumber: number | null;
  /** Where the rider comes from before heats 21-22 are ridden ("3rd after heat 20"). Else empty. */
  label: string;
  position: number | null;
  points: number | null;
  time: number | null;
};

export type TournamentHeatView = {
  number: number;
  stage: IndividualStage;
  /** "Heat 7", "Semi-final", "Final". */
  title: string;
  /** For the heat picker: "7", "SF", "F". */
  short: string;
  played: boolean;
  /** sim = run by the engine, set = result chosen by hand. */
  source: "sim" | "set" | null;
  /** Winner's time, null for a heat not run or set by hand. */
  winnerTime: number | null;
  riders: TournamentHeatRiderView[];
};

export type TournamentStandingView = TournamentStanding & { firstName: string; lastName: string };

/** Riders that ride a stage together, e.g. one semi-final ("Final", "Semi-final 1", ...). */
export type TournamentGroup = { label: string; riderIds: string[] };

export type IndividualTournamentData = {
  id: string;
  /** country = a national cycle tournament, gp = a Grand Prix round, gpe = the GP qualifier. */
  competition: "country" | "gp" | "gpe";
  nation: { code: string; name: string };
  /** Lower case, like the `country` filter. For GP and GPE the filter value "gp" / "gpe". */
  country: string;
  division: IndividualDivision;
  tournament: number;
  /** Tournaments in the cycle. */
  tournaments: number;
  status: IndividualTournamentStatus;
  heatsPlayed: number;
  heatsTotal: number;
  /** The heat that can be ridden now, null when the tournament is finished. */
  nextHeat: number | null;
  /** false = start numbers and riders are a preview of what Start will create. */
  started: boolean;
  regularDone: boolean;
  /** After the regular round: who rides the final directly and who the semi-final (ids). */
  qualified: { direct: string[]; semifinal: string[] };
  /** Same information as a list of stages, for formats with more than one semi-final. */
  groups: TournamentGroup[];
  weather: Weather;
  track: { trackLength: number; surface: Surface };
  /** By start number. */
  riders: TournamentRiderView[];
  /** All heats of the format: ridden ones with results, the rest with their lineup or labels. */
  heats: TournamentHeatView[];
  /** Classification and points; a projection while `complete` is false. */
  standings: TournamentStandingView[];
  complete: boolean;
  /** A tournament of a finished season (History): no test tools. */
  readOnly: boolean;
  /** Id of the finished season ("1") for History, null for the current one. */
  season: string | null;
};

export function personOf(riderId: string): TournamentPerson {
  const rider = RIDER_BY_ID.get(riderId);
  if (!rider) throw new Error(`Unknown rider ${riderId}`);
  return {
    id: rider.id,
    firstName: rider.firstName,
    lastName: rider.lastName,
    age: rider.age,
    skills: {
      strength: rider.strength,
      technique: rider.technique,
      fighting: rider.fighting,
      reflex: rider.reflex,
      condition: rider.condition,
    },
  };
}

/**
 * One tournament for its page. A tournament that has not started is a preview built the way Start
 * will build it (same seed, so the same start numbers). Null = no such tournament.
 */
export async function getIndividualTournament(
  id: string,
): Promise<IndividualTournamentData | null> {
  const parsed = parseIndividualFixtureId(id);
  const nation = NATIONS.find((item) => item.code.toLowerCase() === parsed?.country);
  if (
    !parsed ||
    !nation ||
    parsed.competitionId !== DEFINITION.id ||
    parsed.tournament < 1 ||
    parsed.tournament > tournamentsOf(DEFINITION, parsed.division) ||
    !DEFINITION.divisions.includes(parsed.division)
  ) {
    return null;
  }
  const { country, division, tournament } = parsed;

  const row = await getRow(id);
  let stored: StoredTournament;
  if (row.data) {
    stored = storedTournamentSchema.parse(row.data);
  } else {
    const { record } = await readCycleData(country, division);
    stored = newStoredTournament({
      def: DEFINITION,
      country,
      division,
      tournament,
      riderIds: record?.riderIds ?? (await pick(country, division)),
      attempt: row.attempt,
      luck: simLuck(),
    });
  }

  const progress = tournamentProgress(stored, DEFINITION);
  const result = tournamentResult(stored, DEFINITION);
  const startNumberOf = (riderId: string) => stored.startOrder.indexOf(riderId) + 1;
  const heatsPlayed = stored.heats.length;

  const heats = INDIVIDUAL_16.heats.map((format): TournamentHeatView => {
    const played = stored.heats.find((heat) => heat.number === format.number);
    const riders: TournamentHeatRiderView[] = played
      ? [...played.riders]
          .sort((a, b) => a.gate - b.gate)
          .map((rider) => ({
            gate: rider.gate,
            helmet: rider.helmet,
            riderId: rider.riderId,
            firstName: personOf(rider.riderId).firstName,
            lastName: personOf(rider.riderId).lastName,
            startNumber: startNumberOf(rider.riderId),
            label: "",
            position: rider.position,
            points: rider.points,
            time: rider.time,
          }))
      : heatLineup(stored, DEFINITION, format.number).map((entry) => {
          // A projection from a regular round that is still going on is not shown as a name.
          const known =
            entry.riderId !== null &&
            (entry.source.kind !== "regular-rank" || progress.regularDone);
          const riderId = known ? entry.riderId : null;
          const person = riderId ? personOf(riderId) : null;
          return {
            gate: entry.gate,
            helmet: helmetOfGate(entry.gate)!,
            riderId,
            firstName: person?.firstName ?? "",
            lastName: person?.lastName ?? "",
            startNumber: riderId ? startNumberOf(riderId) : null,
            label: format.stage === "regular" ? "" : sourceLabel(entry.source),
            position: null,
            points: null,
            time: null,
          };
        });

    return {
      number: format.number,
      stage: format.stage,
      title: heatTitle(format.number),
      short: heatShort(format.number),
      played: Boolean(played),
      source: played?.source ?? null,
      winnerTime: played?.riders.find((rider) => rider.position === 1)?.time ?? null,
      riders,
    };
  });

  return {
    id,
    competition: "country",
    nation: { code: nation.code, name: nation.name },
    country,
    division,
    tournament,
    tournaments: tournamentsOf(DEFINITION, division),
    status:
      heatsPlayed === 0
        ? "not-started"
        : heatsPlayed >= INDIVIDUAL_16.heatsTotal
          ? "finished"
          : "in-progress",
    heatsPlayed,
    heatsTotal: INDIVIDUAL_16.heatsTotal,
    nextHeat: nextHeatNumber(stored),
    started: heatsPlayed > 0,
    regularDone: progress.regularDone,
    qualified: { direct: progress.direct, semifinal: progress.semifinal },
    groups: [
      { label: "Final", riderIds: progress.direct },
      { label: "Semi-final", riderIds: progress.semifinal },
    ],
    weather: stored.weather,
    track: { ...INDIVIDUAL_16.conditions },
    riders: stored.startOrder.map((riderId, i) => ({ ...personOf(riderId), startNumber: i + 1 })),
    heats,
    standings: result.standings.map((standing) => ({
      ...standing,
      firstName: personOf(standing.riderId).firstName,
      lastName: personOf(standing.riderId).lastName,
    })),
    complete: result.complete,
    readOnly: false,
    season: null,
  };
}

// --- For the Grand Prix -----------------------------------------------------------------------

/**
 * Final order of a national cycle (best first) and whether every tournament of it is finished.
 * The Grand Prix takes the champion (1st) and the GPE riders (2nd, 3rd) from here.
 */
export async function getCycleStanding(
  country: string,
  division: IndividualDivision,
  options: { requireComplete?: boolean } = {},
): Promise<{ complete: boolean; riderIds: string[] }> {
  const { tournaments } = await readCycleData(country, division);
  const complete = Array.from({ length: tournamentsOf(DEFINITION, division) }, (_, i) =>
    tournaments.get(i + 1),
  ).every((tournament) => tournament && tournament.heats.length >= INDIVIDUAL_16.heatsTotal);
  if (!complete && options.requireComplete) return { complete, riderIds: [] };

  const table = await getIndividualTable(country, division);
  return { complete, riderIds: table.rows.map((row) => row.riderId) };
}
