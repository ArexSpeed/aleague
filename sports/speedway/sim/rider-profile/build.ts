import type { IndividualDefinition, StoredTournament } from "../../types/individual";
import type { GrandPrixDefinition } from "../../types/grand-prix";
import {
  RIDER_COMPETITIONS,
  type RiderCompetitionId,
  type RiderMatchRef,
  type RiderNumbers,
  type RiderStatLine,
} from "../../types/rider-profile";
import type { StoredTeamEvent } from "../../types/team-event";
import { GRAND_PRIX_16 } from "../individual/format";
import { cycleTable } from "../individual/cycle";
import { tournamentResult } from "../individual/result";
import { tournamentsOf } from "../individual/definition";
import { grandPrixResult } from "../grand-prix/result";
import { parseGrandPrixId, roundsOf } from "../grand-prix/ids";
import { grandPrixTable } from "../grand-prix/table";
import { toSummary, type MatchLike } from "../match-summary";
import { newAcc, telemetry, type Acc } from "../stats";
import { fixtureInfo } from "./fixture-info";

/**
 * Numbers of the riders in one season, from the stored records of that season. Pure: no I/O, so the
 * live season (api/rider-profile.ts) and the finished ones (scripts/build-rider-history.ts) count alike.
 * A part that is not given is left out, so a page loads only what its tab shows.
 */
export type RiderBuildInput = {
  /** Two-team matches by fixture id. */
  matches?: Record<string, MatchLike>;
  /** Clubs / nations of a match; null = unknown, the match is then not listed in Games. */
  sidesOf?: (fixtureId: string, match: MatchLike) => { homeId: string; awayId: string } | null;
  /** Multi-team matches by fixture id (without the "event-" prefix of the record). */
  events?: Iterable<readonly [string, StoredTeamEvent]>;
  /** Tournaments of the individual cycles and of the Grand Prix, by record id. */
  tournaments?: Iterable<readonly [string, StoredTournament]>;
  individual?: IndividualDefinition;
  grandPrix?: GrandPrixDefinition;
};

export type RiderBuild = {
  matches: Record<string, RiderMatchRef>;
  riders: Map<string, RiderNumbers>;
};

const ORDER = new Map(RIDER_COMPETITIONS.map((item, i) => [item.id as RiderCompetitionId, i]));

const EVENT_ID =
  /^(nation-fours|nation-junior-fours|nation-pairs|nation-junior-pairs|tournaments-pairs|tournaments-fours|tournaments-regio)-/;
const CYCLE_ID = /^individual-country-([a-z]{3})-(junior|open)-t(\d+)$/;

export function buildRiderNumbers(input: RiderBuildInput): RiderBuild {
  const riders = new Map<string, RiderNumbers>();
  const of = (id: string) => {
    let rider = riders.get(id);
    if (!rider) riders.set(id, (rider = { stats: [], games: [] }));
    return rider;
  };
  const refs: Record<string, RiderMatchRef> = {};

  /** Heats per rider and competition. */
  const acc = new Map<string, Map<RiderCompetitionId, Acc>>();
  const accOf = (riderId: string, competition: RiderCompetitionId) => {
    let byCompetition = acc.get(riderId);
    if (!byCompetition) acc.set(riderId, (byCompetition = new Map()));
    let found = byCompetition.get(competition);
    if (!found) byCompetition.set(competition, (found = newAcc()));
    return found;
  };

  for (const [fixtureId, match] of Object.entries(input.matches ?? {})) {
    const info = fixtureInfo(fixtureId);
    if (!info) continue;
    const summary = toSummary(match);
    const sides = input.sidesOf?.(fixtureId, match);
    if (sides && summary.riders.length > 0) {
      refs[fixtureId] = [sides.homeId, sides.awayId, summary.home, summary.away];
    }
    for (const line of summary.riders) {
      const total = accOf(line.id, info.competition);
      total.matches.add(fixtureId);
      total.heats += line.heats;
      total.points += line.points;
      total.bonus += line.bonus;
      line.places.forEach((count, i) => (total.places[i]! += count));
      if (sides) {
        of(line.id).games.push([
          fixtureId,
          line.side === "home" ? 0 : 1,
          line.heats,
          line.points,
          line.bonus,
        ]);
      }
    }
  }

  for (const [fixtureId, match] of input.events ?? []) {
    const competition = EVENT_ID.exec(fixtureId)?.[1] as RiderCompetitionId | undefined;
    if (!competition) continue;
    for (const heat of match.heats) {
      for (const rider of heat.riders) {
        const total = accOf(rider.riderId, competition);
        total.matches.add(fixtureId);
        total.heats++;
        total.points += rider.points;
        total.places[rider.position - 1]!++;
      }
    }
  }

  for (const [riderId, byCompetition] of acc) {
    for (const [competition, total] of byCompetition) {
      const t = telemetry(total);
      of(riderId).stats.push({
        kind: "team",
        competition,
        matches: t.matches,
        heats: t.heats,
        points: t.points,
        bonus: t.bonus,
        avgMatch: t.avgMatch,
        avgHeat: t.avgHeat,
        places: [t.firsts, t.seconds, t.thirds, t.fourths],
      });
    }
  }

  for (const line of individualLines(input)) of(line.riderId).stats.push(line.line);

  for (const rider of riders.values()) {
    rider.stats.sort((a, b) => ORDER.get(a.competition)! - ORDER.get(b.competition)!);
    rider.games.sort((a, b) => {
      const x = fixtureInfo(a[0])!;
      const y = fixtureInfo(b[0])!;
      return ORDER.get(x.competition)! - ORDER.get(y.competition)! || x.order - y.order;
    });
  }

  return { matches: refs, riders };
}

/** Places of the individual competitions: one table per national cycle and per Grand Prix. */
function individualLines({ tournaments, individual, grandPrix }: RiderBuildInput) {
  const cycles = new Map<
    string,
    { division: "junior" | "open"; list: Map<number, StoredTournament> }
  >();
  const gp = new Map<"junior" | "open", Map<number, StoredTournament>>();

  for (const [id, stored] of tournaments ?? []) {
    if (stored.heats.length === 0) continue;
    const cycle = CYCLE_ID.exec(id);
    if (cycle) {
      const [, nation, division, n] = cycle;
      const key = `${nation}-${division}`;
      let entry = cycles.get(key);
      if (!entry) {
        cycles.set(key, (entry = { division: division as "junior" | "open", list: new Map() }));
      }
      entry.list.set(Number(n), stored);
      continue;
    }
    const parsed = parseGrandPrixId(id);
    if (parsed?.stage === "gp") {
      let rounds = gp.get(parsed.division);
      if (!rounds) gp.set(parsed.division, (rounds = new Map()));
      rounds.set(parsed.round, stored);
    }
  }

  const lines: { riderId: string; line: RiderStatLine }[] = [];
  const ridersOf = (list: Iterable<StoredTournament>) => [
    ...new Set([...list].flatMap((stored) => stored.startOrder)),
  ];

  if (individual) {
    for (const { division, list } of cycles.values()) {
      const count = tournamentsOf(individual, division);
      const results = Array.from({ length: count }, (_, i) => {
        const stored = list.get(i + 1);
        return stored ? (stored.result ?? tournamentResult(stored, individual)) : null;
      });
      const complete = results.every((result) => result?.complete);
      const rows = cycleTable(
        ridersOf(list.values()),
        results.map((r) => r && new Map(r.standings.map((s) => [s.riderId, s.total]))),
        results.map((r) =>
          r?.complete ? new Map(r.standings.map((s) => [s.riderId, s.place])) : null,
        ),
      );
      for (const row of rows) {
        lines.push({
          riderId: row.riderId,
          line: {
            kind: "individual",
            competition: `country-${division}`,
            place: row.rank,
            points: row.total,
            wins: row.wins,
            podiums: row.podiums,
            tournaments: row.perTournament.filter((value) => value !== null).length,
            complete,
          },
        });
      }
    }
  }

  if (grandPrix) {
    for (const [division, list] of gp) {
      // A round counts only when it is finished, like the GP table.
      const results = Array.from({ length: roundsOf(grandPrix, division) }, (_, i) => {
        const stored = list.get(i + 1);
        if (!stored || stored.heats.length < GRAND_PRIX_16.heatsTotal) return null;
        const result = stored.result ?? grandPrixResult(stored, grandPrix, GRAND_PRIX_16);
        return new Map(result.standings.map((s) => [s.riderId, s.place]));
      });
      if (!results.some(Boolean)) continue;
      const complete = results.every(Boolean);
      for (const row of grandPrixTable(ridersOf(list.values()), results, grandPrix.roundPoints)) {
        lines.push({
          riderId: row.riderId,
          line: {
            kind: "individual",
            competition: `gp-${division}`,
            place: row.rank,
            points: row.total,
            wins: row.wins,
            podiums: row.places.filter((place) => place !== null && place <= 3).length,
            tournaments: row.places.filter((place) => place !== null).length,
            complete,
          },
        });
      }
    }
  }

  return lines;
}
