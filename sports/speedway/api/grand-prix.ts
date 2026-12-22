import { GRAND_PRIX_DEFINITION as DEF, NATIONS, RIDER_BY_ID } from "@/sports/speedway/data/season";
import {
  getCycleStanding,
  personOf,
  toView,
  type IndividualRiderView,
  type IndividualTournamentData,
  type IndividualTournamentStatus,
  type TournamentHeatRiderView,
  type TournamentHeatView,
} from "@/sports/speedway/api/individual";
import {
  GRAND_PRIX_16,
  GRAND_PRIX_QUALIFIER_16,
  helmetOfGate,
  type IndividualFormat,
} from "@/sports/speedway/sim/individual/format";
import { JUNIOR_MAX_AGE } from "@/sports/speedway/engine/v1/squad";
import { heatShort, heatTitle, sourceLabel } from "@/sports/speedway/sim/individual/labels";
import { heatLineup, isRegularDone, nextHeatNumber } from "@/sports/speedway/sim/individual/play";
import {
  generateGrandPrixFixtures,
  gpeId,
  gpFieldId,
  gpRoundId,
  GRAND_PRIX_PREFIX,
  parseGrandPrixId,
  roundsOf,
  type GrandPrixStage,
} from "@/sports/speedway/sim/grand-prix/ids";
import {
  qualifyGrandPrixRiders,
  type GrandPrixEntrant,
} from "@/sports/speedway/sim/grand-prix/qualify";
import { grandPrixResult } from "@/sports/speedway/sim/grand-prix/result";
import { newStoredGrandPrix } from "@/sports/speedway/sim/grand-prix/start";
import { grandPrixTable, type GrandPrixRow } from "@/sports/speedway/sim/grand-prix/table";
import { readRecordsByPrefix, saveRecord, getRow } from "@/sports/speedway/sim/results-store";
import { simLuck } from "@/sports/speedway/sim/sim-config";
import {
  grandPrixFieldSchema,
  type GrandPrixField,
  type GrandPrixSource,
} from "@/sports/speedway/types/grand-prix";
import {
  storedTournamentSchema,
  type IndividualDivision,
  type StoredTournament,
} from "@/sports/speedway/types/individual";

const nameOf = (id: string) => {
  const rider = RIDER_BY_ID.get(id);
  return rider ? `${rider.firstName} ${rider.lastName}` : id;
};
const nationOf = (id: string) => RIDER_BY_ID.get(id)?.nation ?? "";

export const formatOf = (stage: GrandPrixStage): IndividualFormat =>
  stage === "gpe" ? GRAND_PRIX_QUALIFIER_16 : GRAND_PRIX_16;

type Available<T> = { ok: true; value: T } | { ok: false; reason: string };

type GrandPrixData = {
  tournaments: Map<string, StoredTournament>;
  fields: Map<IndividualDivision, GrandPrixField>;
};

async function readData(): Promise<GrandPrixData> {
  const raw = await readRecordsByPrefix(GRAND_PRIX_PREFIX);
  const tournaments = new Map<string, StoredTournament>();
  const fields = new Map<IndividualDivision, GrandPrixField>();
  for (const [id, data] of raw) {
    const field = /^individual-gp-(junior|open)-field$/.exec(id);
    if (field) fields.set(field[1] as IndividualDivision, grandPrixFieldSchema.parse(data));
    else if (parseGrandPrixId(id)) tournaments.set(id, storedTournamentSchema.parse(data));
  }
  return { tournaments, fields };
}

const resultOf = (stored: StoredTournament, stage: GrandPrixStage) =>
  stored.result ?? grandPrixResult(stored, DEF, formatOf(stage));

const statusOf = (heatsPlayed: number, heatsTotal: number): IndividualTournamentStatus =>
  heatsPlayed === 0 ? "not-started" : heatsPlayed >= heatsTotal ? "finished" : "in-progress";

type NationalRiders = { champions: string[]; qualifiers: string[] };

async function nationalRiders(division: IndividualDivision): Promise<Available<NationalRiders>> {
  const { championPlace, qualifierPlaces, requireFinished } = DEF.qualification;
  const standings = await Promise.all(
    NATIONS.map(async (nation) => ({
      code: nation.code,
      ...(await getCycleStanding(nation.code.toLowerCase(), division, {
        requireComplete: requireFinished,
      })),
    })),
  );

  const open = standings.filter((standing) => !standing.complete);
  if (requireFinished && open.length > 0) {
    return {
      ok: false,
      reason: `Available when every national cycle is finished (${open.map((s) => s.code).join(", ")} still riding).`,
    };
  }
  const champions = standings
    .map((standing) => standing.riderIds[championPlace - 1])
    .filter((id): id is string => !!id);
  const qualifiers = standings.flatMap((standing) =>
    qualifierPlaces.map((place) => standing.riderIds[place - 1]).filter((id): id is string => !!id),
  );
  if (qualifiers.length !== DEF.ridersPerRound) {
    return {
      ok: false,
      reason: `The GPE needs ${DEF.ridersPerRound} riders, found ${qualifiers.length}.`,
    };
  }
  return { ok: true, value: { champions, qualifiers } };
}

export const getGpeRiderIds = async (
  division: IndividualDivision,
): Promise<Available<string[]>> => {
  const national = await nationalRiders(division);
  return national.ok ? { ok: true, value: national.value.qualifiers } : national;
};

export type GrandPrixEntrantView = GrandPrixEntrant & { name: string; nation: string };

export type GrandPrixFieldView =
  | { ready: false; reason: string; stored: false; entrants: [] }
  | { ready: true; reason: null; stored: boolean; entrants: GrandPrixEntrantView[] };

const withNames = (entrants: GrandPrixEntrant[]): GrandPrixEntrantView[] =>
  entrants.map((entrant) => ({
    ...entrant,
    name: nameOf(entrant.riderId),
    nation: nationOf(entrant.riderId),
  }));

async function computeField(
  division: IndividualDivision,
  data: GrandPrixData,
): Promise<Available<GrandPrixEntrant[]>> {
  const national = await nationalRiders(division);
  if (!national.ok) return national;

  const gpe = data.tournaments.get(gpeId(division));
  const gpeDone =
    gpe &&
    (gpe.heats.length >= GRAND_PRIX_QUALIFIER_16.heatsTotal || !DEF.qualification.requireFinished);
  if (!gpe || !gpeDone || gpe.heats.length === 0) {
    return { ok: false, reason: "Available when the GPE is finished." };
  }

  try {
    return {
      ok: true,
      value: qualifyGrandPrixRiders({
        previousTop: DEF.previousTop[division] ?? [],
        nationalChampions: national.value.champions,
        gpeRanking: resultOf(gpe, "gpe").standings.map((row) => row.riderId),
        size: DEF.ridersPerRound,
        // Junior GP: last season's top 3 keep the place only while they are still juniors.
        canRidePreviousTop: (riderId) => {
          if (division !== "junior") return true;
          const rider = RIDER_BY_ID.get(riderId);
          return !rider || rider.age <= JUNIOR_MAX_AGE;
        },
      }),
    };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "Qualification failed",
    };
  }
}

export async function getGrandPrixField(division: IndividualDivision): Promise<GrandPrixFieldView> {
  const data = await readData();
  return fieldView(division, data);
}

async function fieldView(
  division: IndividualDivision,
  data: GrandPrixData,
): Promise<GrandPrixFieldView> {
  const stored = data.fields.get(division);
  if (stored) {
    return { ready: true, reason: null, stored: true, entrants: withNames(stored.entrants) };
  }
  const computed = await computeField(division, data);
  return computed.ok
    ? { ready: true, reason: null, stored: false, entrants: withNames(computed.value) }
    : { ready: false, reason: computed.reason, stored: false, entrants: [] };
}

export async function ensureGrandPrixField(
  division: IndividualDivision,
): Promise<GrandPrixEntrant[]> {
  const data = await readData();
  const stored = data.fields.get(division);
  if (stored) return stored.entrants;

  const computed = await computeField(division, data);
  if (!computed.ok) throw new Error(computed.reason);
  const field: GrandPrixField = {
    entrants: computed.value,
    selectedAt: new Date().toISOString(),
  };
  await saveRecord(gpFieldId(division), field);
  return field.entrants;
}

const SOURCE_LABEL: Record<GrandPrixSource, string> = {
  "previous-top": "Last season",
  "national-champion": "National champion",
  gpe: "GPE",
};

export type GrandPrixTableRow = GrandPrixRow & {
  name: string;
  nation: string;
  source: string;
  /** Heat points of R1..Rn, null = not finished (yet). */
  scores: (number | null)[];
  podiums: number;
};

export type GrandPrixTableView = {
  field: GrandPrixFieldView;
  rows: GrandPrixTableRow[];
  played: number[];
  rounds: number;
  /** The riders of the field, for the aside. */
  riders: IndividualRiderView[];
  /** Page id of R1..Rn, null while nothing was ridden. */
  roundLinks: (string | null)[];
};

export async function getGrandPrixTable(division: IndividualDivision): Promise<GrandPrixTableView> {
  const data = await readData();
  const field = await fieldView(division, data);

  const results = Array.from({ length: roundsOf(DEF, division) }, (_, i) => {
    const stored = data.tournaments.get(gpRoundId(division, i + 1));
    if (!stored || stored.heats.length < GRAND_PRIX_16.heatsTotal) return null;
    return resultOf(stored, "gp").standings;
  });
  const perRound = results.map((standings) =>
    standings ? new Map(standings.map((row) => [row.riderId, row.place])) : null,
  );
  const scores = results.map((standings) =>
    standings ? new Map(standings.map((row) => [row.riderId, row.total])) : null,
  );

  const sourceOf = new Map(field.entrants.map((entrant) => [entrant.riderId, entrant]));
  const rows = grandPrixTable(
    field.entrants.map((entrant) => entrant.riderId),
    perRound,
    DEF.roundPoints,
  ).map((row) => {
    const entrant = sourceOf.get(row.riderId);
    if (!entrant) throw new Error(`Missing Grand Prix field entrant ${row.riderId}`);
    return {
      ...row,
      name: entrant.name,
      nation: entrant.nation,
      source:
        entrant.source === "gpe" && entrant.gpeRank
          ? `${SOURCE_LABEL.gpe} #${entrant.gpeRank}`
          : SOURCE_LABEL[entrant.source],
      scores: scores.map((round) => round?.get(row.riderId) ?? null),
      podiums: row.places.filter((place) => place !== null && place <= 3).length,
    };
  });

  return {
    field,
    rows,
    played: perRound.flatMap((places, i) => (places ? [i + 1] : [])),
    rounds: roundsOf(DEF, division),
    riders: toView(field.entrants.map((entrant) => entrant.riderId)),
    roundLinks: results.map((_, i) => {
      const id = gpRoundId(division, i + 1);
      return data.tournaments.get(id)?.heats.length ? id : null;
    }),
  };
}

export type GpeTableRow = {
  riderId: string;
  name: string;
  nation: string;
  place: number;
  total: number;
  advances: boolean;
};

export type GpeTableView = {
  available: boolean;
  reason: string | null;
  started: boolean;
  complete: boolean;
  rows: GpeTableRow[];
  advancing: number | null;
};

export async function getGpeTable(division: IndividualDivision): Promise<GpeTableView> {
  const data = await readData();
  const stored = data.tournaments.get(gpeId(division));
  const field = data.fields.get(division);
  const advancing = field
    ? field.entrants.filter((entrant) => entrant.source === "gpe").length
    : null;
  const advancingIds = new Set(
    field?.entrants
      .filter((entrant) => entrant.source === "gpe")
      .map((entrant) => entrant.riderId) ?? [],
  );

  if (stored && stored.heats.length > 0) {
    const result = resultOf(stored, "gpe");
    return {
      available: true,
      reason: null,
      started: true,
      complete: result.complete,
      advancing,
      rows: result.standings.map((row) => ({
        riderId: row.riderId,
        name: nameOf(row.riderId),
        nation: nationOf(row.riderId),
        place: row.place,
        total: row.total,
        advances: advancingIds.has(row.riderId),
      })),
    };
  }

  const riders = await getGpeRiderIds(division);
  return {
    available: riders.ok,
    reason: riders.ok ? null : riders.reason,
    started: false,
    complete: false,
    advancing,
    rows: riders.ok
      ? riders.value.map((riderId, i) => ({
          riderId,
          name: nameOf(riderId),
          nation: nationOf(riderId),
          place: i + 1,
          total: 0,
          advances: false,
        }))
      : [],
  };
}

export type GrandPrixFixtureView = {
  id: string;
  stage: GrandPrixStage;
  round: number;
  title: string;
  venue: { name: string; city: string | null } | null;
  status: IndividualTournamentStatus;
  heatsPlayed: number;
  heatsTotal: number;
  winner: string | null;
  leaders: { name: string; total: number }[];
  available: boolean;
};

export async function getGrandPrixFixtures(
  division: IndividualDivision,
): Promise<GrandPrixFixtureView[]> {
  const data = await readData();
  const gpeRiders = await getGpeRiderIds(division);
  const fieldKnown = (await fieldView(division, data)).ready;

  return generateGrandPrixFixtures(DEF)
    .filter((fixture) => fixture.division === division)
    .map((fixture) => {
      const format = formatOf(fixture.stage);
      const stored = data.tournaments.get(fixture.id);
      const heatsPlayed = stored?.heats.length ?? 0;
      const standings = stored && heatsPlayed > 0 ? resultOf(stored, fixture.stage).standings : [];
      const venue = DEF.venues.find((item) => item.id === fixture.venueId);
      return {
        id: fixture.id,
        stage: fixture.stage,
        round: fixture.round,
        title: fixture.stage === "gpe" ? "GPE" : `Round ${fixture.round}`,
        venue: venue ? { name: venue.name, city: venue.city } : null,
        status: statusOf(heatsPlayed, format.heatsTotal),
        heatsPlayed,
        heatsTotal: format.heatsTotal,
        winner: heatsPlayed >= format.heatsTotal ? nameOf(standings[0]!.riderId) : null,
        leaders: standings
          .slice(0, 4)
          .map((row) => ({ name: nameOf(row.riderId), total: row.total })),
        available: Boolean(stored) || (fixture.stage === "gpe" ? gpeRiders.ok : fieldKnown),
      };
    });
}

export async function getGrandPrixTournament(id: string): Promise<IndividualTournamentData | null> {
  const parsed = parseGrandPrixId(id);
  if (
    !parsed ||
    !DEF.divisions.includes(parsed.division) ||
    parsed.round < 1 ||
    parsed.round > (parsed.stage === "gpe" ? 1 : roundsOf(DEF, parsed.division))
  ) {
    return null;
  }
  const { stage, division, round } = parsed;
  const format = formatOf(stage);

  const row = await getRow(id);
  let stored: StoredTournament;
  if (row.data) {
    stored = storedTournamentSchema.parse(row.data);
  } else {
    let riderIds: string[];
    if (stage === "gpe") {
      const riders = await getGpeRiderIds(division);
      if (!riders.ok) return null;
      riderIds = riders.value;
    } else {
      const field = await getGrandPrixField(division);
      if (!field.ready) return null;
      riderIds = field.entrants.map((entrant) => entrant.riderId);
    }
    stored = newStoredGrandPrix({
      def: DEF,
      stage,
      division,
      round,
      riderIds,
      attempt: row.attempt,
      luck: simLuck(),
    });
  }

  const result = grandPrixResult(stored, DEF, format);
  const regularDone = isRegularDone(stored, format);
  const startNumberOf = (riderId: string) => stored.startOrder.indexOf(riderId) + 1;
  const heatsPlayed = stored.heats.length;

  const heats = format.heats.map((formatHeat): TournamentHeatView => {
    const played = stored.heats.find((heat) => heat.number === formatHeat.number);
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
      : heatLineup(stored, DEF, formatHeat.number, format).map((entry) => {
          const known =
            entry.riderId !== null && (entry.source.kind !== "regular-rank" || regularDone);
          const riderId = known ? entry.riderId : null;
          const person = riderId ? personOf(riderId) : null;
          return {
            gate: entry.gate,
            helmet: helmetOfGate(entry.gate)!,
            riderId,
            firstName: person?.firstName ?? "",
            lastName: person?.lastName ?? "",
            startNumber: riderId ? startNumberOf(riderId) : null,
            label: formatHeat.stage === "regular" ? "" : sourceLabel(entry.source, format),
            position: null,
            points: null,
            time: null,
          };
        });

    return {
      number: formatHeat.number,
      stage: formatHeat.stage,
      title: heatTitle(formatHeat.number, format),
      short: heatShort(formatHeat.number, format),
      played: Boolean(played),
      source: played?.source ?? null,
      winnerTime: played?.riders.find((rider) => rider.position === 1)?.time ?? null,
      riders,
    };
  });

  const groups = regularDone
    ? heats
        .filter((heat) => heat.stage === "semifinal")
        .map((heat) => ({
          label: heat.title,
          riderIds: heat.riders.flatMap((rider) => rider.riderId ?? []),
        }))
    : [];

  return {
    id,
    competition: stage,
    nation:
      stage === "gpe" ? { code: "GPE", name: "GP Qualifier" } : { code: "GP", name: "Grand Prix" },
    country: stage,
    division,
    tournament: round,
    tournaments: stage === "gpe" ? 1 : roundsOf(DEF, division),
    status: statusOf(heatsPlayed, format.heatsTotal),
    heatsPlayed,
    heatsTotal: format.heatsTotal,
    nextHeat: nextHeatNumber(stored, format),
    started: heatsPlayed > 0,
    regularDone,
    qualified: { direct: [], semifinal: groups.flatMap((group) => group.riderIds) },
    groups,
    weather: stored.weather,
    track: { ...format.conditions },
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

export type GrandPrixRoundView = {
  round: number;
  id: string;
  venue: string;
  city: string | null;
};

export async function getGrandPrixRounds(
  division: IndividualDivision,
): Promise<GrandPrixRoundView[]> {
  return DEF.venues.slice(0, roundsOf(DEF, division)).map((venue, i) => ({
    round: i + 1,
    id: gpRoundId(division, i + 1),
    venue: venue.name,
    city: venue.city,
  }));
}

export async function getGrandPrixRound(division: IndividualDivision, round: number) {
  const fixture = generateGrandPrixFixtures(DEF).find(
    (item) => item.stage === "gp" && item.division === division && item.round === round,
  );
  if (!fixture) throw new Error(`Unknown GP round ${round} for ${division}`);
  const venue = DEF.venues[round - 1];
  return { fixture, venue: venue?.name ?? "TBD", city: venue?.city ?? null };
}

export type QualifiedRiderView = GrandPrixEntrantView;

export async function getGrandPrixQualified(
  division: IndividualDivision,
): Promise<{ selectedAt: string; entrants: QualifiedRiderView[] }> {
  const field = await getGrandPrixField(division);
  return {
    selectedAt: field.ready
      ? ((await readData()).fields.get(division)?.selectedAt ?? new Date(0).toISOString())
      : new Date(0).toISOString(),
    entrants: field.ready ? field.entrants : [],
  };
}
