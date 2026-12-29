import { z } from "zod";

import { SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import { nationSchema, riderSchema } from "@/sports/speedway/data/schema";
import {
  helmetOfGate,
  INDIVIDUAL_16,
  type IndividualFormat,
} from "@/sports/speedway/sim/individual/format";
import { heatShort, heatTitle } from "@/sports/speedway/sim/individual/labels";
import { tournamentProgress } from "@/sports/speedway/sim/individual/play";
import { tournamentResult } from "@/sports/speedway/sim/individual/result";
import { tournamentsOf } from "@/sports/speedway/sim/individual/definition";
import { parseIndividualFixtureId } from "@/sports/speedway/sim/individual/fixtures";
import { parseGrandPrixId, roundsOf } from "@/sports/speedway/sim/grand-prix/ids";
import { grandPrixResult } from "@/sports/speedway/sim/grand-prix/result";
import { parseHistoryMatchId, seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { getRow } from "@/sports/speedway/sim/results-store";
import { grandPrixDefinitionSchema } from "@/sports/speedway/types/grand-prix";
import {
  individualDefinitionSchema,
  storedTournamentSchema,
  type StoredTournament,
} from "@/sports/speedway/types/individual";
import { formatOf } from "./grand-prix";
import type {
  IndividualTournamentData,
  TournamentHeatRiderView,
  TournamentHeatView,
  TournamentPerson,
} from "./individual";
import { getSeasonRiders } from "./history-store";

/**
 * An individual tournament of a finished season (a national cycle tournament, a Grand Prix round or
 * the GPE), opened from the History tab (id `s1-individual-country-ark-open-t1`, see
 * sim/history-match-id.ts). It is only read: the saved tournament comes from the database row of that
 * season, riders, nations and rules from that season's files. Same shape as getIndividualTournament,
 * so the tournament page shows it unchanged. Null = no such finished tournament.
 */

const worlds = new WeakMap<
  object,
  { riders: Map<string, z.infer<typeof riderSchema>>; nations: z.infer<typeof nationSchema>[] }
>();

async function worldOf(seasonId: SeasonId) {
  const files = SEASON_FILES[seasonId];
  // Keyed by the list of riders: it is new after the season was closed again.
  const raw = await getSeasonRiders(seasonId, z.array(riderSchema).parse(files.riders));
  const cached = worlds.get(raw);
  if (cached) return cached;
  const world = {
    riders: new Map(raw.map((rider) => [rider.id, rider])),
    nations: z.array(nationSchema).parse(files.nations),
  };
  worlds.set(raw, world);
  return world;
}

export async function getHistoryIndividualTournament(
  historyId: string,
): Promise<IndividualTournamentData | null> {
  const ref = parseHistoryMatchId(historyId);
  if (!ref) return null;
  const seasonId = seasonIdOf(ref.season) as SeasonId;
  if (!(seasonId in SEASON_FILES)) return null;
  const files = SEASON_FILES[seasonId];
  const world = await worldOf(seasonId);

  const personOf = (riderId: string): TournamentPerson => {
    const rider = world.riders.get(riderId);
    if (!rider) throw new Error(`Unknown rider ${riderId} in season ${ref.season}`);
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
  };

  // What differs between a national cycle tournament and a Grand Prix round or the GPE.
  const individual = parseIndividualFixtureId(ref.fixtureId);
  const grandPrix = individual ? null : parseGrandPrixId(ref.fixtureId);
  let head: Pick<
    IndividualTournamentData,
    "competition" | "nation" | "country" | "division" | "tournament" | "tournaments"
  >;
  let format: IndividualFormat = INDIVIDUAL_16;
  let resultOf: (stored: StoredTournament) => ReturnType<typeof tournamentResult>;
  let groupsOf: (
    stored: StoredTournament,
    heats: TournamentHeatView[],
  ) => Pick<IndividualTournamentData, "qualified" | "groups">;

  if (individual) {
    const def = individualDefinitionSchema.parse(files.individual);
    const nation = world.nations.find((item) => item.code.toLowerCase() === individual.country);
    if (
      !nation ||
      individual.competitionId !== def.id ||
      !def.divisions.includes(individual.division) ||
      individual.tournament < 1 ||
      individual.tournament > tournamentsOf(def, individual.division)
    ) {
      return null;
    }
    head = {
      competition: "country",
      nation: { code: nation.code, name: nation.name },
      country: individual.country,
      division: individual.division,
      tournament: individual.tournament,
      tournaments: tournamentsOf(def, individual.division),
    };
    resultOf = (stored) => stored.result ?? tournamentResult(stored, def);
    groupsOf = (stored) => {
      const progress = tournamentProgress(stored, def);
      return {
        qualified: { direct: progress.direct, semifinal: progress.semifinal },
        groups: [
          { label: "Final", riderIds: progress.direct },
          { label: "Semi-final", riderIds: progress.semifinal },
        ],
      };
    };
  } else if (grandPrix) {
    const def = grandPrixDefinitionSchema.parse(files.grandPrix);
    const { stage, division, round } = grandPrix;
    if (
      !def.divisions.includes(division) ||
      round < 1 ||
      round > (stage === "gpe" ? 1 : roundsOf(def, division))
    ) {
      return null;
    }
    format = formatOf(stage);
    head = {
      competition: stage,
      nation:
        stage === "gpe"
          ? { code: "GPE", name: "GP Qualifier" }
          : { code: "GP", name: "Grand Prix" },
      country: stage,
      division,
      tournament: round,
      tournaments: stage === "gpe" ? 1 : roundsOf(def, division),
    };
    resultOf = (stored) => stored.result ?? grandPrixResult(stored, def, format);
    groupsOf = (_, heats) => {
      const groups = heats
        .filter((heat) => heat.stage === "semifinal")
        .map((heat) => ({
          label: heat.title,
          riderIds: heat.riders.flatMap((rider) => rider.riderId ?? []),
        }));
      return {
        qualified: { direct: [], semifinal: groups.flatMap((group) => group.riderIds) },
        groups,
      };
    };
  } else {
    return null;
  }

  const row = await getRow(ref.fixtureId, seasonId);
  if (!row.data) return null;
  const stored = storedTournamentSchema.parse(row.data);
  // A finished season has every heat ridden: nothing to project.
  if (stored.heats.length < format.heatsTotal) return null;

  const startNumberOf = (riderId: string) => stored.startOrder.indexOf(riderId) + 1;
  const heats = format.heats.map((formatHeat): TournamentHeatView => {
    const played = stored.heats.find((heat) => heat.number === formatHeat.number)!;
    const riders = [...played.riders]
      .sort((a, b) => a.gate - b.gate)
      .map((rider): TournamentHeatRiderView => ({
        gate: rider.gate,
        helmet: helmetOfGate(rider.gate)!,
        riderId: rider.riderId,
        firstName: personOf(rider.riderId).firstName,
        lastName: personOf(rider.riderId).lastName,
        startNumber: startNumberOf(rider.riderId),
        label: "",
        position: rider.position,
        points: rider.points,
        time: rider.time,
      }));
    return {
      number: formatHeat.number,
      stage: formatHeat.stage,
      title: heatTitle(formatHeat.number, format),
      short: heatShort(formatHeat.number, format),
      played: true,
      source: played.source ?? null,
      winnerTime: played.riders.find((rider) => rider.position === 1)?.time ?? null,
      riders,
    };
  });

  const result = resultOf(stored);

  return {
    id: historyId,
    ...head,
    status: "finished",
    heatsPlayed: stored.heats.length,
    heatsTotal: format.heatsTotal,
    nextHeat: null,
    started: true,
    regularDone: true,
    ...groupsOf(stored, heats),
    weather: stored.weather,
    track: { ...format.conditions },
    riders: stored.startOrder.map((riderId, i) => ({ ...personOf(riderId), startNumber: i + 1 })),
    heats,
    standings: result.standings.map((standing) => ({
      ...standing,
      firstName: personOf(standing.riderId).firstName,
      lastName: personOf(standing.riderId).lastName,
    })),
    complete: true,
    readOnly: true,
    season: ref.season,
  };
}
