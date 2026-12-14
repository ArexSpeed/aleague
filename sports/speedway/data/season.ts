import { z } from "zod";

import clubsJson from "./season-1/clubs.json";
import fixturesJson from "./season-1/fixtures.json";
import nationsJson from "./season-1/nations.json";
import ridersJson from "./season-1/riders.json";
import nationGamesJson from "./season-1/nation-games.json";
import tournamentsJson from "./season-1/tournaments.json";
import cupJson from "./season-1/cup.json";
import individualJson from "./season-1/individual.json";
import grandPrixJson from "./season-1/grand-prix.json";
import regioJson from "./season-1/regio.json";
import superCupJson from "./season-1/supercup.json";
import matchFormatsJson from "./season-1/match-formats.json";
import { getFormat } from "../engine/v1/formats";
import { cupDefinitionSchema } from "../types/cup";
import { individualDefinitionSchema } from "../types/individual";
import { grandPrixDefinitionSchema } from "../types/grand-prix";
import { generateGrandPrixFixtures } from "../sim/grand-prix/ids";
import { assertCupDefinition } from "../sim/cup/definition";
import { assertIndividualDefinition } from "../sim/individual/definition";
import { generateIndividualFixtures } from "../sim/individual/fixtures";
import { regioDefinitionSchema } from "../types/regio";
import { superCupDefinitionSchema } from "../types/supercup";
import { assertRegioDefinition } from "../sim/regio/definition";
import { generateRegioFixtures } from "../sim/regio/fixtures";
import { buildRegioGroups } from "../sim/regio/groups";
import {
  clubSchema,
  leagueSeasonSchema,
  fixtureSchema,
  matchFormatsSchema,
  nationSchema,
  riderSchema,
  type Club,
  type Fixture,
} from "./schema";
import { tournamentDefSchema, type TournamentDef } from "../types/tournaments";
import { generateCupFixtures } from "../sim/cup/fixtures";
import { generateSuperCupFixtures } from "../sim/supercup/fixtures";
import { buildCupPlan } from "../sim/cup/plan";
import competitionsJson from "./season-1/competitions.json";
import { generateLeagueFinalFixtures } from "../sim/league/fixtures";
import nationEventsJson from "./season-1/nation-events.json";
import { nationEventsSchema } from "../types/team-event";
import { assertTeamEventDefinitions } from "../sim/team-event/definition";
import { generateTeamEventFixtures } from "../sim/team-event/fixtures";

/**
 * Season 1 data, read and validated once. The only place that knows the data comes from
 * JSON files; when it moves to Supabase, only this file and the api/* layer change.
 */
export const CLUBS = z.array(clubSchema).parse(clubsJson);
export const NATIONS = z.array(nationSchema).parse(nationsJson);
export const RIDERS = z.array(riderSchema).parse(ridersJson);
export const SEASON_FIXTURES = z.array(fixtureSchema).parse(fixturesJson);
export const NATION_GAMES_FIXTURES = z.array(fixtureSchema).parse(nationGamesJson);
export const LEAGUE_SEASON = leagueSeasonSchema.parse(competitionsJson);
/** Final stages of the leagues: no clubs of their own, see sim/league/resolve.ts. */
export const { fixtures: LEAGUE_FINAL_FIXTURES, slots: LEAGUE_FINAL_SLOTS } =
  generateLeagueFinalFixtures(LEAGUE_SEASON, SEASON_FIXTURES);
export const TOURNAMENTS = z.array(tournamentDefSchema).parse(tournamentsJson);
export const MATCH_FORMATS = matchFormatsSchema.parse(matchFormatsJson);
// An unknown format id fails here with a clear error, not in the middle of a match.
for (const entry of [MATCH_FORMATS.default, ...Object.values(MATCH_FORMATS.competitions)]) {
  getFormat(entry.format);
}

export const TOURNAMENT_BY_ID = new Map<string, TournamentDef>(TOURNAMENTS.map((t) => [t.id, t]));

export const CUP_DEFINITION = cupDefinitionSchema.parse(cupJson);
assertCupDefinition(CUP_DEFINITION, CLUBS);

const CUP_CLUB_COUNT = CLUBS.filter((club) =>
  CUP_DEFINITION.leagues.includes(club.leagueId),
).length;
export const CUP_PLAN = buildCupPlan(CUP_DEFINITION, CUP_CLUB_COUNT);
export const CUP_FIXTURES = generateCupFixtures(CUP_DEFINITION, CUP_PLAN);

export const SUPERCUP_DEFINITION = superCupDefinitionSchema.parse(superCupJson);
const unknownTestClub = SUPERCUP_DEFINITION.testField.find(
  (id) => !CLUBS.some((club) => club.id === id),
);
if (unknownTestClub) throw new Error(`supercup.json: unknown club "${unknownTestClub}"`);

export const SUPERCUP_FIXTURES = generateSuperCupFixtures(SUPERCUP_DEFINITION);

export const INDIVIDUAL_DEFINITION = individualDefinitionSchema.parse(individualJson);
assertIndividualDefinition(
  INDIVIDUAL_DEFINITION,
  RIDERS,
  NATIONS.map((nation) => nation.code),
);

export const INDIVIDUAL_FIXTURES = generateIndividualFixtures(
  INDIVIDUAL_DEFINITION,
  NATIONS.map((nation) => nation.code),
);

/** Individual > GP and GPE: the season definition and its generated tournaments (no static file). */
export const GRAND_PRIX_DEFINITION = grandPrixDefinitionSchema.parse(grandPrixJson);
export const GRAND_PRIX_FIXTURES = generateGrandPrixFixtures(GRAND_PRIX_DEFINITION);

/**
 * Regio: 8 groups of 6 clubs by region, four-team matches. Not part of MATCH_FIXTURES: those have two clubs
 * (homeId, awayId); Regio joins them with the multi-team match model.
 */
export const REGIO_DEFINITION = regioDefinitionSchema.parse(regioJson);
assertRegioDefinition(REGIO_DEFINITION, CLUBS);
export const REGIO_GROUPS = buildRegioGroups(CLUBS, REGIO_DEFINITION);
export const REGIO_FIXTURES = generateRegioFixtures(REGIO_DEFINITION, REGIO_GROUPS);

/**
 * Nation Fours and Pairs (Open and Junior): multi-nation matches. Not part of MATCH_FIXTURES,
 * which have two sides (homeId, awayId).
 */
export const NATION_EVENT_DEFINITIONS = nationEventsSchema.parse(nationEventsJson).competitions;
assertTeamEventDefinitions(
  NATION_EVENT_DEFINITIONS,
  NATIONS.map((nation) => nation.code),
);
export const NATION_EVENT_FIXTURES = generateTeamEventFixtures(NATION_EVENT_DEFINITIONS);

/** Every fixture a match can be opened from: league, nations (league, junior, games), cup and SuperCup. */
export const MATCH_FIXTURES: Fixture[] = [
  ...SEASON_FIXTURES,
  ...LEAGUE_FINAL_FIXTURES,
  ...NATION_GAMES_FIXTURES,
  ...CUP_FIXTURES,
  ...SUPERCUP_FIXTURES,
];

/** Club by id or by 3-letter short code (riders.json references clubs by short code). */
export const CLUB_BY_REF = new Map<string, Club>(
  CLUBS.flatMap((club): [string, Club][] => [
    [club.id, club],
    [club.short, club],
  ]),
);

const unknownClub = RIDERS.find((rider) => !CLUB_BY_REF.has(rider.clubId));
if (unknownClub) {
  throw new Error(
    `riders.json: rider ${unknownClub.id} has unknown clubId "${unknownClub.clubId}"`,
  );
}
