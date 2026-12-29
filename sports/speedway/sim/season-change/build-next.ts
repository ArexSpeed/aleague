import { z } from "zod";

import { fixtureSchema, leagueSeasonSchema, regionSchema, type Rider } from "../../data/schema";
import type { SeasonFiles } from "../../data/seasons";
import { JUNIOR_MAX_AGE } from "../../engine/v1/squad";
import type { SeasonArchive } from "../archive/types";
import type { CarryOver } from "./carry-over";
import { buildLeagueFixtures, type ScheduleLeague } from "./fixtures";
import { newJuniors } from "./juniors";
import type { ClubMove } from "./movement";
import { planNextSeason, type PlanLeague } from "./plan";

/** Places of the Nation League table that start in each Nation Games group. */
export const NATION_GAMES_SEEDS: Record<string, number[]> = { A: [1, 4, 5, 8], B: [2, 3, 6, 7] };

export type NextSeasonInput = {
  /** Files of the finished season. */
  files: SeasonFiles;
  /** Riders of the finished season WITH the edits of Teams > Riders. */
  riders: Rider[];
  archive: SeasonArchive;
  /** Number of the new season. The same number and data always give the same result. */
  season: number;
};

export type NextSeason = {
  /** Without `savedAt`, which is set when the files are saved. */
  files: SeasonFiles;
  moves: ClubMove[];
  /** Riders after aging, without the new juniors. */
  riders: Rider[];
  juniors: Rider[];
  carryOver: CarryOver;
  nationGamesGroups: Record<string, string[]>;
};

type RawClub = {
  id: string;
  short: string;
  fullName: string;
  regionId: string;
  leagueId: string;
  group?: string;
};
type RawFixture = z.infer<typeof fixtureSchema>;

/** Puts the nations of the new table into the group matches, the round robin stays the same. */
function nationGamesOf(fixtures: RawFixture[], archive: SeasonArchive) {
  const table = archive.competitions.find((c) => c.id === "nation-league");
  if (!table?.complete) throw new Error("Nation League is not finished");
  const ranking = [...table.places].sort((a, b) => a.place - b.place).map((p) => p.teamId);

  const groups: Record<string, string[]> = {};
  const replace = new Map<string, string>();
  for (const [group, places] of Object.entries(NATION_GAMES_SEEDS)) {
    const codes = places.map((place) => {
      const code = ranking[place - 1];
      if (!code) throw new Error(`Nation League has no place ${place}`);
      return code;
    });
    const old = [
      ...new Set(
        fixtures
          .filter((f) => f.stage === "regular" && f.group === group)
          .flatMap((f) => [f.homeId, f.awayId]),
      ),
    ];
    if (old.length !== codes.length) throw new Error(`Nation Games group ${group}: wrong size`);
    old.forEach((code, i) => replace.set(`${group}:${code}`, codes[i]!));
    groups[group] = codes;
  }

  const next = fixtures.map((f) =>
    f.stage === "regular"
      ? {
          ...f,
          homeId: replace.get(`${f.group}:${f.homeId}`)!,
          awayId: replace.get(`${f.group}:${f.awayId}`)!,
        }
      : f,
  );
  return { fixtures: next, groups };
}

/** Builds the JSON files of the next season. Pure: no I/O. */
export function buildNextSeason(input: NextSeasonInput): NextSeason {
  const { files, archive, season } = input;
  const clubs = files.clubs as unknown as RawClub[];
  const competitions = leagueSeasonSchema.parse(files.competitions);
  const { calendar } = files.competitions as unknown as { calendar: { regionalEvery: number } };

  const leagues: PlanLeague[] = competitions.competitions.map((league) => {
    const regular = league.stages[0]!;
    return {
      id: league.id,
      level: league.level,
      groups: regular.type === "double-round-robin" ? regular.groups : [],
    };
  });
  const plan = planNextSeason({
    archive,
    leagues,
    movement: competitions.movement,
    clubs,
    riders: input.riders,
    progressionSeed: `season-${season}:progression`,
    juniorMaxAge: JUNIOR_MAX_AGE,
  });

  const juniors = newJuniors({
    riders: plan.riders,
    clubs: plan.clubs,
    regions: z.array(regionSchema).parse(files.regions),
    juniorMaxAge: JUNIOR_MAX_AGE,
    seed: `season-${season}:juniors`,
  });

  const scheduled = competitions.competitions as unknown as ScheduleLeague[];
  const nationFixtures = z
    .array(fixtureSchema)
    .parse(files.fixtures)
    .filter((f) => f.competitionId.startsWith("nation-"));
  const nationGames = nationGamesOf(z.array(fixtureSchema).parse(files.nationGames), archive);

  const next = structuredClone(files) as unknown as Record<string, unknown>;
  delete next.savedAt;
  const data = next as unknown as {
    cup: { seed: string };
    individual: { seed: string; override: Record<string, unknown> };
    grandPrix: { seed: string; previousTop: CarryOver["grandPrixTop"] };
    superCup: { defender: string | null };
    regio: { numbering: { seed: string } };
    tournaments: { id: string; seeds?: Record<string, string> }[];
  };

  next.clubs = plan.clubs;
  next.riders = [...plan.riders, ...juniors];
  next.fixtures = [
    ...buildLeagueFixtures(scheduled, plan.clubs, calendar.regionalEvery),
    ...nationFixtures,
  ];
  next.nationGames = nationGames.fixtures;
  data.cup.seed = `cup-s${season}`;
  data.individual.seed = `individual-s${season}`;
  data.individual.override = {};
  data.grandPrix.seed = `gp-s${season}`;
  data.grandPrix.previousTop = plan.carryOver.grandPrixTop;
  data.superCup.defender = plan.carryOver.superCupDefender;
  data.regio.numbering.seed = `regio-s${season}-numbers`;
  for (const tournament of data.tournaments) {
    for (const round of Object.keys(tournament.seeds ?? {})) {
      tournament.seeds![round] = `${tournament.id}-s${season}-${round}`;
    }
  }

  return {
    files: next as unknown as SeasonFiles,
    moves: plan.moves,
    riders: plan.riders,
    juniors,
    carryOver: plan.carryOver,
    nationGamesGroups: nationGames.groups,
  };
}
