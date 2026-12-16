import {
  NATION_EVENT_DEFINITIONS,
  NATION_EVENT_FIXTURES,
  REGIO_DEFINITION,
  REGIO_FIXTURES,
  REGIO_GROUPS,
  TOURNAMENT_BY_ID,
} from "@/sports/speedway/data/season";
import { getEventFormat } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent } from "@/sports/speedway/types/team-event";

import { classifyRegioMatch } from "../regio/match-result";
import { toRegioResult } from "../regio/results";
import { competitionPlaces } from "../team-event/resolve";
import { computeStatsOfEvents } from "../team-event/stats";
import { tournamentRanking } from "../tournament/ranking";
import { resolveTournamentRounds, tournamentFixtureIds } from "../tournament/rounds";
import type { MatchLike } from "../match-summary";
import type { ArchiveMedal, ArchiveRiderStats, ArchiveStage, CompetitionArchive } from "./types";

/**
 * Archive of the competitions kept in `event-*` records: nation Fours and Pairs (senior and junior),
 * club Pairs and Fours tournaments, Regio. Pure. `events` = stored matches by fixture id.
 */

export type EventsInput = {
  events: ReadonlyMap<string, StoredTeamEvent>;
  matches: Record<string, MatchLike>;
  /** Final Nation League / Nation Junior order (best first), null while it is not finished. */
  nationLeagueOrder: Record<string, string[] | null>;
};

export type Built = { competition: CompetitionArchive; medals: ArchiveMedal[] };

type Entry = readonly [string, StoredTeamEvent];

/** Riders of every team: the team is `nations[team]` of the match (nation code or club id). */
function ridersByTeam(entries: Iterable<Entry>) {
  const ridersOf = new Map<string, Set<string>>();
  const teamOfRider = new Map<string, string>();
  for (const [, match] of entries) {
    for (const heat of match.heats) {
      for (const rider of heat.riders) {
        const team = match.nations[rider.team];
        if (!team) continue;
        teamOfRider.set(rider.riderId, team);
        if (!ridersOf.has(team)) ridersOf.set(team, new Set());
        ridersOf.get(team)!.add(rider.riderId);
      }
    }
  }
  return { ridersOf, teamOfRider };
}

function statsOf(entries: Entry[]): ArchiveRiderStats[] {
  const { teamOfRider } = ridersByTeam(entries);
  return [...computeStatsOfEvents(entries).entries()]
    .map(([riderId, stats]) => ({ riderId, teamId: teamOfRider.get(riderId) ?? null, stats }))
    .sort((a, b) => b.stats.points - a.stats.points || a.riderId.localeCompare(b.riderId));
}

function medalsOf(
  competitionId: string,
  places: { place: number; teamId: string }[],
  ridersOf: Map<string, Set<string>>,
): ArchiveMedal[] {
  return places
    .filter((p) => p.place <= 3)
    .map((p) => ({
      competitionId,
      place: p.place as 1 | 2 | 3,
      teamId: p.teamId,
      riderIds: [...(ridersOf.get(p.teamId) ?? [])].sort(),
    }));
}

function nationEvent(tag: string, input: EventsInput): Built {
  const definition = NATION_EVENT_DEFINITIONS.find((def) => def.id === tag)!;
  const fixtures = NATION_EVENT_FIXTURES.filter((fixture) => fixture.competitionId === tag);
  const entries = fixtures.flatMap((f): Entry[] => {
    const stored = input.events.get(f.id);
    return stored ? [[f.id, stored]] : [];
  });
  const leagueKey = tag.includes("-junior-") ? "nation-junior" : "nation-league";
  const seeds = new Set(definition.seedOrder);
  const leagueOrder = input.nationLeagueOrder[leagueKey]?.filter((code) => seeds.has(code)) ?? null;

  const places = competitionPlaces({
    definition,
    fixtures,
    leagueOrder,
    stored: new Map(entries),
  });
  const decided = places.flatMap((p) => (p.nation ? [{ place: p.place, teamId: p.nation }] : []));
  const { ridersOf } = ridersByTeam(entries);
  return {
    competition: {
      id: tag,
      name: tag
        .split("-")
        .map((w) => w[0]!.toUpperCase() + w.slice(1))
        .join(" "),
      kind: "team-event",
      scope: "nation",
      complete: places.length > 0 && places.every((p) => p.nation !== null),
      places: decided,
      riderStats: statsOf(entries),
    },
    medals: medalsOf(tag, decided, ridersOf),
  };
}

function clubTournament(id: string, input: EventsInput): Built | null {
  const def = TOURNAMENT_BY_ID.get(id);
  if (!def?.matchFormat) return null;
  const ids = tournamentFixtureIds(def);
  const entries = ids.flatMap((fixtureId): Entry[] => {
    const stored = input.events.get(fixtureId);
    return stored ? [[fixtureId, stored]] : [];
  });
  const { clubs } = tournamentRanking(def, input.matches, input.events);
  const rounds = resolveTournamentRounds(def, clubs, input.events);

  const stages: ArchiveStage[] = rounds.flatMap((round) =>
    round.groups.flatMap((group) =>
      group.standings
        ? [
            {
              id: group.fixtureId,
              label: `${round.def.id} ${group.number}`,
              rows: group.standings.map((row) => ({
                teamId: row.clubId,
                position: row.position,
                points: row.points,
              })),
            },
          ]
        : [],
    ),
  );
  // The places are those of the final match; the other places are not decided by the rules.
  const final = rounds.at(-1)?.groups[0]?.standings ?? null;
  const decided = final ? final.map((row) => ({ place: row.position, teamId: row.clubId })) : [];
  const { ridersOf } = ridersByTeam(entries);
  return {
    competition: {
      id,
      name: id.replace("tournaments-", "Tournament ").replace(/^./, (c) => c.toUpperCase()),
      kind: "tournament",
      scope: "club",
      complete: final !== null,
      places: decided,
      stages,
      riderStats: statsOf(entries),
    },
    medals: medalsOf(id, decided, ridersOf),
  };
}

/** Regio: every group has its own final, so every group is its own competition (tournaments-regio-g<N>). */
function regio(input: EventsInput): Built[] {
  const heatsTotal = getEventFormat(REGIO_DEFINITION.matchFormat).heats.length;
  return REGIO_GROUPS.map((group) => {
    const id = `tournaments-regio-g${group.number}`;
    const fixtures = REGIO_FIXTURES.filter((fixture) => fixture.group === group.number);
    const entries = fixtures.flatMap((f): Entry[] => {
      const stored = input.events.get(f.id);
      return stored ? [[f.id, stored]] : [];
    });
    const finalFixture = fixtures.find((f) => f.round === REGIO_DEFINITION.final.id);
    const finalStored = finalFixture ? input.events.get(finalFixture.id) : undefined;
    const finalResult =
      finalFixture && finalStored ? toRegioResult(finalFixture, finalStored, heatsTotal) : null;
    const classified = finalResult ? classifyRegioMatch(finalResult) : [];
    const decided = classified.map((row) => ({ place: row.place, teamId: row.clubId }));
    const { ridersOf } = ridersByTeam(entries);
    return {
      competition: {
        id,
        name: `Regio Group ${group.number}`,
        kind: "regio-group" as const,
        scope: "club" as const,
        complete: finalResult !== null,
        places: decided,
        stages: classified.length
          ? [
              {
                id: "final",
                label: "Final",
                rows: classified.map((row) => ({
                  teamId: row.clubId,
                  position: row.place,
                  points: row.points,
                })),
              },
            ]
          : [],
        riderStats: statsOf(entries),
      },
      medals: medalsOf(id, decided, ridersOf),
    };
  });
}

export function buildEventCompetitions(input: EventsInput): Built[] {
  return [
    ...NATION_EVENT_DEFINITIONS.map((def) => nationEvent(def.id, input)),
    ...["tournaments-pairs", "tournaments-fours"].flatMap((id) => clubTournament(id, input) ?? []),
    ...regio(input),
  ];
}
