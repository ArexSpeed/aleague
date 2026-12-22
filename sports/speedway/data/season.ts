import { z } from "zod";

import { CURRENT_FILES } from "./seasons";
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
import { generateLeagueFinalFixtures } from "../sim/league/fixtures";
import { nationEventsSchema } from "../types/team-event";
import { assertTeamEventDefinitions } from "../sim/team-event/definition";
import { generateTeamEventFixtures } from "../sim/team-event/fixtures";

const FILES = CURRENT_FILES;

/**
 * Season 1 data, read and validated once. The only place that knows the data comes from
 * JSON files; when it moves to Supabase, only this file and the api/* layer change.
 */
export const CLUBS = z.array(clubSchema).parse(FILES.clubs);
export const NATIONS = z.array(nationSchema).parse(FILES.nations);
export const RIDERS = z.array(riderSchema).parse(FILES.riders);
/**
 * Riders by id. RIDERS and this map are LIVE: rider edits saved in the database (Teams > Riders)
 * are applied to them in place by `applyStoredRiders` (data/stored-riders.ts), so every module that
 * reads them sees the current skills, age, club and nation. Never copy them into your own map.
 */
export const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
export const SEASON_FIXTURES = z.array(fixtureSchema).parse(FILES.fixtures);
export const NATION_GAMES_FIXTURES = z.array(fixtureSchema).parse(FILES.nationGames);
export const LEAGUE_SEASON = leagueSeasonSchema.parse(FILES.competitions);
/** Final stages of the leagues: no clubs of their own, see sim/league/resolve.ts. */
export const { fixtures: LEAGUE_FINAL_FIXTURES, slots: LEAGUE_FINAL_SLOTS } =
  generateLeagueFinalFixtures(LEAGUE_SEASON, SEASON_FIXTURES);
export const TOURNAMENTS = z.array(tournamentDefSchema).parse(FILES.tournaments);
export const MATCH_FORMATS = matchFormatsSchema.parse(FILES.matchFormats);
// An unknown format id fails here with a clear error, not in the middle of a match.
for (const entry of [MATCH_FORMATS.default, ...Object.values(MATCH_FORMATS.competitions)]) {
  getFormat(entry.format);
}

export const TOURNAMENT_BY_ID = new Map<string, TournamentDef>(TOURNAMENTS.map((t) => [t.id, t]));

export const CUP_DEFINITION = cupDefinitionSchema.parse(FILES.cup);
assertCupDefinition(CUP_DEFINITION, CLUBS);

const CUP_CLUB_COUNT = CLUBS.filter((club) =>
  CUP_DEFINITION.leagues.includes(club.leagueId),
).length;
export const CUP_PLAN = buildCupPlan(CUP_DEFINITION, CUP_CLUB_COUNT);
export const CUP_FIXTURES = generateCupFixtures(CUP_DEFINITION, CUP_PLAN);

export const SUPERCUP_DEFINITION = superCupDefinitionSchema.parse(FILES.superCup);
const unknownTestClub = SUPERCUP_DEFINITION.testField.find(
  (id) => !CLUBS.some((club) => club.id === id),
);
if (unknownTestClub) throw new Error(`supercup.json: unknown club "${unknownTestClub}"`);

export const SUPERCUP_FIXTURES = generateSuperCupFixtures(SUPERCUP_DEFINITION);

export const INDIVIDUAL_DEFINITION = individualDefinitionSchema.parse(FILES.individual);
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
export const GRAND_PRIX_DEFINITION = grandPrixDefinitionSchema.parse(FILES.grandPrix);
export const GRAND_PRIX_FIXTURES = generateGrandPrixFixtures(GRAND_PRIX_DEFINITION);

/**
 * Regio: 8 groups of 6 clubs by region, four-team matches. Not part of MATCH_FIXTURES: those have two clubs
 * (homeId, awayId); Regio joins them with the multi-team match model.
 */
export const REGIO_DEFINITION = regioDefinitionSchema.parse(FILES.regio);
assertRegioDefinition(REGIO_DEFINITION, CLUBS);
export const REGIO_GROUPS = buildRegioGroups(CLUBS, REGIO_DEFINITION);
export const REGIO_FIXTURES = generateRegioFixtures(REGIO_DEFINITION, REGIO_GROUPS);

/**
 * Nation Fours and Pairs (Open and Junior): multi-nation matches. Not part of MATCH_FIXTURES,
 * which have two sides (homeId, awayId).
 */
export const NATION_EVENT_DEFINITIONS = nationEventsSchema.parse(FILES.nationEvents).competitions;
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
