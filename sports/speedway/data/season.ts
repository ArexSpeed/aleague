import { z } from "zod";

import { setCurrentSeason } from "./current-season";
import {
  CURRENT_FILES,
  CURRENT_SEASON_ID,
  SEASON_FILES,
  setCurrentFiles,
  type SeasonFiles,
  type SeasonId,
} from "./seasons";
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

/** Reads and validates the files of one season. Throws on bad data, nothing is changed then. */
function build(FILES: SeasonFiles) {
  const CLUBS = z.array(clubSchema).parse(FILES.clubs);
  const NATIONS = z.array(nationSchema).parse(FILES.nations);
  const RIDERS = z.array(riderSchema).parse(FILES.riders);
  /**
   * Riders by id. RIDERS and this map are LIVE: rider edits saved in the database (Teams > Riders)
   * are applied to them in place by `applyStoredRiders` (data/stored-riders.ts), so every module that
   * reads them sees the current skills, age, club and nation. Never copy them into your own map.
   */
  const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
  const SEASON_FIXTURES = z.array(fixtureSchema).parse(FILES.fixtures);
  const NATION_GAMES_FIXTURES = z.array(fixtureSchema).parse(FILES.nationGames);
  const LEAGUE_SEASON = leagueSeasonSchema.parse(FILES.competitions);
  /** Final stages of the leagues: no clubs of their own, see sim/league/resolve.ts. */
  const { fixtures: LEAGUE_FINAL_FIXTURES, slots: LEAGUE_FINAL_SLOTS } =
    generateLeagueFinalFixtures(LEAGUE_SEASON, SEASON_FIXTURES);
  const TOURNAMENTS = z.array(tournamentDefSchema).parse(FILES.tournaments);
  const MATCH_FORMATS = matchFormatsSchema.parse(FILES.matchFormats);
  // An unknown format id fails here with a clear error, not in the middle of a match.
  for (const entry of [MATCH_FORMATS.default, ...Object.values(MATCH_FORMATS.competitions)]) {
    getFormat(entry.format);
  }

  const TOURNAMENT_BY_ID = new Map<string, TournamentDef>(TOURNAMENTS.map((t) => [t.id, t]));

  const CUP_DEFINITION = cupDefinitionSchema.parse(FILES.cup);
  assertCupDefinition(CUP_DEFINITION, CLUBS);

  const CUP_CLUB_COUNT = CLUBS.filter((club) =>
    CUP_DEFINITION.leagues.includes(club.leagueId),
  ).length;
  const CUP_PLAN = buildCupPlan(CUP_DEFINITION, CUP_CLUB_COUNT);
  const CUP_FIXTURES = generateCupFixtures(CUP_DEFINITION, CUP_PLAN);

  const SUPERCUP_DEFINITION = superCupDefinitionSchema.parse(FILES.superCup);
  const unknownTestClub = SUPERCUP_DEFINITION.testField.find(
    (id) => !CLUBS.some((club) => club.id === id),
  );
  if (unknownTestClub) throw new Error(`supercup.json: unknown club "${unknownTestClub}"`);

  const SUPERCUP_FIXTURES = generateSuperCupFixtures(SUPERCUP_DEFINITION);

  const INDIVIDUAL_DEFINITION = individualDefinitionSchema.parse(FILES.individual);
  assertIndividualDefinition(
    INDIVIDUAL_DEFINITION,
    RIDERS,
    NATIONS.map((nation) => nation.code),
  );

  const INDIVIDUAL_FIXTURES = generateIndividualFixtures(
    INDIVIDUAL_DEFINITION,
    NATIONS.map((nation) => nation.code),
  );

  /** Individual > GP and GPE: the season definition and its generated tournaments (no static file). */
  const GRAND_PRIX_DEFINITION = grandPrixDefinitionSchema.parse(FILES.grandPrix);
  const GRAND_PRIX_FIXTURES = generateGrandPrixFixtures(GRAND_PRIX_DEFINITION);

  /**
   * Regio: 8 groups of 6 clubs by region, four-team matches. Not part of MATCH_FIXTURES: those have two clubs
   * (homeId, awayId); Regio joins them with the multi-team match model.
   */
  const REGIO_DEFINITION = regioDefinitionSchema.parse(FILES.regio);
  assertRegioDefinition(REGIO_DEFINITION, CLUBS);
  const REGIO_GROUPS = buildRegioGroups(CLUBS, REGIO_DEFINITION);
  const REGIO_FIXTURES = generateRegioFixtures(REGIO_DEFINITION, REGIO_GROUPS);

  /**
   * Nation Fours and Pairs (Open and Junior): multi-nation matches. Not part of MATCH_FIXTURES,
   * which have two sides (homeId, awayId).
   */
  const NATION_EVENT_DEFINITIONS = nationEventsSchema.parse(FILES.nationEvents).competitions;
  assertTeamEventDefinitions(
    NATION_EVENT_DEFINITIONS,
    NATIONS.map((nation) => nation.code),
  );
  const NATION_EVENT_FIXTURES = generateTeamEventFixtures(NATION_EVENT_DEFINITIONS);

  /** Every fixture a match can be opened from: league, nations (league, junior, games), cup and SuperCup. */
  const MATCH_FIXTURES: Fixture[] = [
    ...SEASON_FIXTURES,
    ...LEAGUE_FINAL_FIXTURES,
    ...NATION_GAMES_FIXTURES,
    ...CUP_FIXTURES,
    ...SUPERCUP_FIXTURES,
  ];

  /** Club by id or by 3-letter short code (riders.json references clubs by short code). */
  const CLUB_BY_REF = new Map<string, Club>(
    CLUBS.flatMap((club): [string, Club][] => [
      [club.id, club],
      [club.short, club],
    ]),
  );

  // "" = free agent (Teams > Riders).
  const unknownClub = RIDERS.find((rider) => rider.clubId && !CLUB_BY_REF.has(rider.clubId));
  if (unknownClub) {
    throw new Error(
      `riders.json: rider ${unknownClub.id} has unknown clubId "${unknownClub.clubId}"`,
    );
  }

  return {
    CLUBS,
    NATIONS,
    RIDERS,
    RIDER_BY_ID,
    SEASON_FIXTURES,
    NATION_GAMES_FIXTURES,
    LEAGUE_SEASON,
    TOURNAMENTS,
    MATCH_FORMATS,
    TOURNAMENT_BY_ID,
    CUP_DEFINITION,
    CUP_PLAN,
    CUP_FIXTURES,
    SUPERCUP_DEFINITION,
    SUPERCUP_FIXTURES,
    INDIVIDUAL_DEFINITION,
    INDIVIDUAL_FIXTURES,
    GRAND_PRIX_DEFINITION,
    GRAND_PRIX_FIXTURES,
    REGIO_DEFINITION,
    REGIO_GROUPS,
    REGIO_FIXTURES,
    NATION_EVENT_DEFINITIONS,
    NATION_EVENT_FIXTURES,
    MATCH_FIXTURES,
    CLUB_BY_REF,
    LEAGUE_FINAL_FIXTURES,
    LEAGUE_FINAL_SLOTS,
  };
}

type Season = ReturnType<typeof build>;

/*
 * Data of the CURRENT season, the only place that turns the JSON files into app data.
 * These are live bindings: `switchSeason` replaces them. A module-level value built from them
 * must use seasonMap / seasonSet / seasonArray (current-season.ts).
 *
 * RIDERS and RIDER_BY_ID are also edited in place by `applyStoredRiders` (data/stored-riders.ts),
 * so never copy riders into your own map.
 */
export let CLUBS: Season["CLUBS"];
export let NATIONS: Season["NATIONS"];
export let RIDERS: Season["RIDERS"];
export let RIDER_BY_ID: Season["RIDER_BY_ID"];
export let SEASON_FIXTURES: Season["SEASON_FIXTURES"];
export let NATION_GAMES_FIXTURES: Season["NATION_GAMES_FIXTURES"];
export let LEAGUE_SEASON: Season["LEAGUE_SEASON"];
export let TOURNAMENTS: Season["TOURNAMENTS"];
export let MATCH_FORMATS: Season["MATCH_FORMATS"];
export let TOURNAMENT_BY_ID: Season["TOURNAMENT_BY_ID"];
export let CUP_DEFINITION: Season["CUP_DEFINITION"];
export let CUP_PLAN: Season["CUP_PLAN"];
export let CUP_FIXTURES: Season["CUP_FIXTURES"];
export let SUPERCUP_DEFINITION: Season["SUPERCUP_DEFINITION"];
export let SUPERCUP_FIXTURES: Season["SUPERCUP_FIXTURES"];
export let INDIVIDUAL_DEFINITION: Season["INDIVIDUAL_DEFINITION"];
export let INDIVIDUAL_FIXTURES: Season["INDIVIDUAL_FIXTURES"];
export let GRAND_PRIX_DEFINITION: Season["GRAND_PRIX_DEFINITION"];
export let GRAND_PRIX_FIXTURES: Season["GRAND_PRIX_FIXTURES"];
export let REGIO_DEFINITION: Season["REGIO_DEFINITION"];
export let REGIO_GROUPS: Season["REGIO_GROUPS"];
export let REGIO_FIXTURES: Season["REGIO_FIXTURES"];
export let NATION_EVENT_DEFINITIONS: Season["NATION_EVENT_DEFINITIONS"];
export let NATION_EVENT_FIXTURES: Season["NATION_EVENT_FIXTURES"];
export let MATCH_FIXTURES: Season["MATCH_FIXTURES"];
export let CLUB_BY_REF: Season["CLUB_BY_REF"];
export let LEAGUE_FINAL_FIXTURES: Season["LEAGUE_FINAL_FIXTURES"];
export let LEAGUE_FINAL_SLOTS: Season["LEAGUE_FINAL_SLOTS"];

// One plain assignment per export: Turbopack does not keep an export live when it is only
// reassigned by destructuring (the pages then keep the data of the first season).
function assign(season: Season) {
  CLUBS = season.CLUBS;
  NATIONS = season.NATIONS;
  RIDERS = season.RIDERS;
  RIDER_BY_ID = season.RIDER_BY_ID;
  SEASON_FIXTURES = season.SEASON_FIXTURES;
  NATION_GAMES_FIXTURES = season.NATION_GAMES_FIXTURES;
  LEAGUE_SEASON = season.LEAGUE_SEASON;
  TOURNAMENTS = season.TOURNAMENTS;
  MATCH_FORMATS = season.MATCH_FORMATS;
  TOURNAMENT_BY_ID = season.TOURNAMENT_BY_ID;
  CUP_DEFINITION = season.CUP_DEFINITION;
  CUP_PLAN = season.CUP_PLAN;
  CUP_FIXTURES = season.CUP_FIXTURES;
  SUPERCUP_DEFINITION = season.SUPERCUP_DEFINITION;
  SUPERCUP_FIXTURES = season.SUPERCUP_FIXTURES;
  INDIVIDUAL_DEFINITION = season.INDIVIDUAL_DEFINITION;
  INDIVIDUAL_FIXTURES = season.INDIVIDUAL_FIXTURES;
  GRAND_PRIX_DEFINITION = season.GRAND_PRIX_DEFINITION;
  GRAND_PRIX_FIXTURES = season.GRAND_PRIX_FIXTURES;
  REGIO_DEFINITION = season.REGIO_DEFINITION;
  REGIO_GROUPS = season.REGIO_GROUPS;
  REGIO_FIXTURES = season.REGIO_FIXTURES;
  NATION_EVENT_DEFINITIONS = season.NATION_EVENT_DEFINITIONS;
  NATION_EVENT_FIXTURES = season.NATION_EVENT_FIXTURES;
  MATCH_FIXTURES = season.MATCH_FIXTURES;
  CLUB_BY_REF = season.CLUB_BY_REF;
  LEAGUE_FINAL_FIXTURES = season.LEAGUE_FINAL_FIXTURES;
  LEAGUE_FINAL_SLOTS = season.LEAGUE_FINAL_SLOTS;
}

assign(build(CURRENT_FILES));

/** Throws when the files of a season cannot be read by the app. */
export function assertSeasonFiles(files: SeasonFiles) {
  build(files);
}

/** Makes another registered season the current one. */
export function switchSeason(id: SeasonId) {
  const files = SEASON_FILES[id];
  if (!files) throw new Error(`No files of ${id}`);
  if (id === CURRENT_SEASON_ID && files === CURRENT_FILES) return;
  const season = build(files);
  setCurrentFiles(files);
  assign(season);
  setCurrentSeason(id);
}
