import {
  CUP_DEFINITION,
  CUP_FIXTURES,
  GRAND_PRIX_DEFINITION,
  INDIVIDUAL_DEFINITION,
  LEAGUE_FINAL_FIXTURES,
  LEAGUE_SEASON,
  NATION_EVENT_DEFINITIONS,
  NATION_EVENT_FIXTURES,
  NATION_GAMES_FIXTURES,
  NATIONS,
  REGIO_DEFINITION,
  REGIO_FIXTURES,
  REGIO_GROUPS,
  SEASON_FIXTURES,
  SUPERCUP_DEFINITION,
  SUPERCUP_FIXTURES,
  TOURNAMENT_BY_ID,
} from "@/sports/speedway/data/season";
import type { Fixture } from "@/sports/speedway/data/schema";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import {
  INDIVIDUAL_DIVISIONS,
  storedTournamentSchema,
  type IndividualDivision,
} from "@/sports/speedway/types/individual";
import { storedTeamEventSchema, type StoredTeamEvent } from "@/sports/speedway/types/team-event";

import { buildSeasonArchive } from "../archive/build";
import type { CompetitionArchive } from "../archive/types";
import { gpRoundId, roundsOf } from "../grand-prix/ids";
import { tournamentsOf } from "../individual/definition";
import { individualFixtureId } from "../individual/fixtures";
import { tournamentResult } from "../individual/result";
import type { MatchLike } from "../match-summary";
import { isFinished } from "../stats";
import { tournamentFixtureIds } from "../tournament/rounds";

/**
 * Progress and medalists of every competition of the current season. Pure.
 * The list and the totals come from the season definitions, so a competition that has not started
 * is listed too. Places and `complete` come from the season archive (what End season will save).
 */

export const SUMMARY_SECTIONS = ["League", "Cups", "Tournaments", "Nations", "Individual"] as const;
export type SummarySection = (typeof SUMMARY_SECTIONS)[number];

export type CompetitionStatus = {
  id: string;
  name: string;
  section: SummarySection;
  unit: "rounds" | "matches" | "tournaments";
  played: number;
  total: number;
  /** "check" = everything is played, but the places are still not decided. */
  state: "not-started" | "in-progress" | "finished" | "check";
  /** Who the ids in `medals` are. */
  scope: CompetitionArchive["scope"];
  /** Ids of places 1, 2, 3 (a place can be shared, e.g. SuperCup third). */
  medals: [string[], string[], string[]];
};

export type SeasonStatusInput = {
  /** Two-sided matches by fixture id. */
  matches: Record<string, MatchLike>;
  /** `event-*` and `individual-*` rows by row id, data as stored. */
  records: Record<string, unknown>;
};

type Progress = Pick<CompetitionStatus, "unit" | "played" | "total">;

const title = (id: string) =>
  id
    .split("-")
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(" ");

export function buildSeasonStatus({ matches, records }: SeasonStatusInput): CompetitionStatus[] {
  const archive = buildSeasonArchive({ seasonId: CURRENT_SEASON_ID, matches, records });
  const archived = new Map(archive.competitions.map((c) => [c.id, c]));

  const events = new Map<string, StoredTeamEvent>();
  for (const [id, data] of Object.entries(records)) {
    if (!id.startsWith("event-")) continue;
    const parsed = storedTeamEventSchema.safeParse(data);
    if (parsed.success) events.set(id.slice("event-".length), parsed.data);
  }

  const played = (id: string) => {
    const match = matches[id];
    return Boolean(match && isFinished(match));
  };

  const matchProgress = (fixtures: readonly Fixture[]): Progress => ({
    unit: "matches",
    played: fixtures.filter((f) => played(f.id)).length,
    total: fixtures.length,
  });

  /** A round is played when every match of it is finished. */
  const roundProgress = (fixtures: readonly Fixture[]): Progress => {
    const rounds = new Map<string, boolean>();
    for (const f of fixtures) {
      const key = `${f.stage}:${f.matchday}`;
      rounds.set(key, (rounds.get(key) ?? true) && played(f.id));
    }
    return {
      unit: "rounds",
      played: [...rounds.values()].filter(Boolean).length,
      total: rounds.size,
    };
  };

  const eventProgress = (ids: readonly string[], matchFormat: string): Progress => {
    const heats = getEventFormat(matchFormat).heats.length;
    return {
      unit: "matches",
      played: ids.filter((id) => (events.get(id)?.heats.length ?? 0) >= heats).length,
      total: ids.length,
    };
  };

  const tournamentProgress = (ids: readonly string[], country: boolean): Progress => ({
    unit: "tournaments",
    played: ids.filter((id) => {
      const parsed = storedTournamentSchema.safeParse(records[id]);
      if (!parsed.success) return false;
      const result =
        parsed.data.result ??
        (country ? tournamentResult(parsed.data, INDIVIDUAL_DEFINITION) : null);
      return Boolean(result?.complete);
    }).length,
    total: ids.length,
  });

  const row = (
    id: string,
    name: string,
    section: SummarySection,
    progress: Progress,
    scope: CompetitionStatus["scope"],
  ): CompetitionStatus => {
    const competition = archived.get(id);
    const places = competition?.places ?? [];
    const medalists = (place: number) =>
      places.filter((p) => p.place === place).map((p) => p.teamId);
    const allPlayed = progress.total > 0 && progress.played === progress.total;
    const state = allPlayed
      ? competition?.complete
        ? "finished"
        : "check"
      : progress.played > 0
        ? "in-progress"
        : "not-started";
    return {
      id,
      name,
      section,
      ...progress,
      state,
      scope,
      medals: [medalists(1), medalists(2), medalists(3)],
    };
  };

  const leagues = LEAGUE_SEASON.competitions.map((league) =>
    row(
      league.id,
      title(league.id),
      "League",
      roundProgress(
        [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES].filter((f) => f.competitionId === league.id),
      ),
      "club",
    ),
  );

  const cups = [
    row(CUP_DEFINITION.id, "Cup", "Cups", matchProgress(CUP_FIXTURES), "club"),
    row(SUPERCUP_DEFINITION.id, "SuperCup", "Cups", matchProgress(SUPERCUP_FIXTURES), "club"),
  ];

  const clubTournaments = ["tournaments-pairs", "tournaments-fours"].flatMap((id) => {
    const def = TOURNAMENT_BY_ID.get(id);
    if (!def?.matchFormat) return [];
    const progress = eventProgress(tournamentFixtureIds(def), def.matchFormat);
    return [row(id, def.name, "Tournaments", progress, "club")];
  });

  const regio = REGIO_GROUPS.map((group) =>
    row(
      `tournaments-regio-g${group.number}`,
      `Regio Group ${group.number}`,
      "Tournaments",
      eventProgress(
        REGIO_FIXTURES.filter((f) => f.group === group.number).map((f) => f.id),
        REGIO_DEFINITION.matchFormat,
      ),
      "club",
    ),
  );

  const nationFixtures = (tag: string) => SEASON_FIXTURES.filter((f) => f.competitionId === tag);
  const nations = [
    row(
      "nation-league",
      "Nation League",
      "Nations",
      roundProgress(nationFixtures("nation-league")),
      "nation",
    ),
    row(
      "nation-junior",
      "Nation Junior League",
      "Nations",
      roundProgress(nationFixtures("nation-junior")),
      "nation",
    ),
    row("nation-games", "Nation Games", "Nations", matchProgress(NATION_GAMES_FIXTURES), "nation"),
    ...NATION_EVENT_DEFINITIONS.map((def) =>
      row(
        def.id,
        title(def.id),
        "Nations",
        eventProgress(
          NATION_EVENT_FIXTURES.filter((f) => f.competitionId === def.id).map((f) => f.id),
          def.matchFormat,
        ),
        "nation",
      ),
    ),
  ];

  const countries = INDIVIDUAL_DIVISIONS.flatMap((division: IndividualDivision) =>
    NATIONS.map((nation) => {
      const code = nation.code.toLowerCase();
      const ids = Array.from({ length: tournamentsOf(INDIVIDUAL_DEFINITION, division) }, (_, i) =>
        individualFixtureId(INDIVIDUAL_DEFINITION.id, code, division, i + 1),
      );
      return row(
        `${INDIVIDUAL_DEFINITION.id}-${code}-${division}`,
        `${nation.name} ${title(division)}`,
        "Individual",
        tournamentProgress(ids, true),
        "rider",
      );
    }),
  );

  const grandPrix = GRAND_PRIX_DEFINITION.divisions.map((division) =>
    row(
      `individual-gp-${division}`,
      `Grand Prix ${title(division)}`,
      "Individual",
      tournamentProgress(
        Array.from({ length: roundsOf(GRAND_PRIX_DEFINITION, division) }, (_, i) =>
          gpRoundId(division, i + 1),
        ),
        false,
      ),
      "rider",
    ),
  );

  return [
    ...leagues,
    ...cups,
    ...clubTournaments,
    ...regio,
    ...nations,
    ...grandPrix,
    ...countries,
  ];
}
