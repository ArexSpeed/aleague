import { classifyEvent, eventPlaces, getEventFormat } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent } from "@/sports/speedway/types/team-event";
import { emptyTelemetry, newAcc, telemetry, type Acc, type RiderStats } from "../stats";
import { teamEventTagOf, type TeamEventTag } from "./ids";
import { competitionPlaces, resolveSlots, type ResolveInput } from "./resolve";

/**
 * Rider statistics of the multi-nation matches, calculated from the stored matches. Pure: no I/O.
 * One call = one competition (tag), so Pairs never mixes with Fours, seniors never with juniors,
 * and nothing here touches Nation League (that one lives in computeRiderStats).
 */

/** Matches by fixture id ("nation-pairs-final"). Matches of other tags are ignored. */
export type EventRecords = ReadonlyMap<string, StoredTeamEvent> | Record<string, StoredTeamEvent>;

const entriesOf = (records: EventRecords) =>
  records instanceof Map ? [...records.entries()] : Object.entries(records);

/**
 * Same shape as computeRiderStats (RiderStats). Every heat counts, also in a match that is not
 * finished and also a heat set by hand. A substitute counts for himself. There is no home / away
 * and no bonus point in these matches, so those parts stay empty.
 */
export function computeEventRiderStats(
  records: EventRecords,
  tag: TeamEventTag,
): Map<string, RiderStats> {
  return computeStatsOfEvents(
    entriesOf(records).filter(([fixtureId]) => teamEventTagOf(fixtureId) === tag),
  );
}

/** Rider statistics of the given matches, whatever competition they are from (also club Regio). */
export function computeStatsOfEvents(
  events: Iterable<readonly [string, StoredTeamEvent]>,
): Map<string, RiderStats> {
  const acc = new Map<string, Acc>();

  for (const [fixtureId, match] of events) {
    for (const heat of match.heats) {
      for (const rider of heat.riders) {
        if (!acc.has(rider.riderId)) acc.set(rider.riderId, newAcc());
        const a = acc.get(rider.riderId)!;
        a.matches.add(fixtureId);
        a.heats++;
        a.points += rider.points;
        a.places[rider.position - 1]!++;
      }
    }
  }

  return new Map(
    [...acc.entries()].map(([id, a]) => [
      id,
      { ...telemetry(a), home: emptyTelemetry(), away: emptyTelemetry() },
    ]),
  );
}

/** What the nation aside shows for one nation in one team event competition. */
export type NationEventStats = {
  /** Place in the competition: "3", or "–" while it is not decided. */
  place: string;
  /** Matches with at least one heat ridden. */
  events: number;
  points: number;
  /** Rides of the nation's riders. */
  heats: number;
  /** Number of 1st, 2nd and 3rd places of the nation's riders. */
  places: [number, number, number];
};

export type NationEventGame = {
  /** Fixture id, the match page is matches/<id>. */
  id: string;
  /** "SF1", "SF2", "Final". */
  label: string;
  status: "not-started" | "in-progress" | "finished";
  heatsPlayed: number;
  heatsTotal: number;
  /** Place in this match (provisional while it is in progress), null before the first heat. */
  place: number | null;
  points: number | null;
};

export type NationEventPanel = { stats: NationEventStats; games: NationEventGame[] };

/** "semi-2" -> "SF2", "final" -> "Final". */
export const eventStageLabel = (stage: string) => {
  const semi = /^semi-(\d+)$/.exec(stage);
  return semi ? `SF${semi[1]}` : stage === "final" ? "Final" : stage;
};

/**
 * Stats and games of one nation: the matches it rides (or is going to ride, when the slot is already
 * decided), with its place and points in each. Pure: the caller loads the input (context.ts).
 */
export function computeNationEventPanel(input: ResolveInput, nation: string): NationEventPanel {
  const stats: NationEventStats = {
    place: "–",
    events: 0,
    points: 0,
    heats: 0,
    places: [0, 0, 0],
  };
  const games: NationEventGame[] = [];

  for (const fixture of input.fixtures) {
    const format = getEventFormat(fixture.matchFormat);
    const stored = input.stored.get(fixture.id);
    const takesPart = stored
      ? stored.nations.includes(nation)
      : resolveSlots(input, fixture).some((slot) => slot.nation === nation);
    if (!takesPart) continue;

    const heatsPlayed = stored?.heats.length ?? 0;
    const game: NationEventGame = {
      id: fixture.id,
      label: eventStageLabel(fixture.stage),
      status:
        heatsPlayed >= format.heats.length
          ? "finished"
          : heatsPlayed > 0
            ? "in-progress"
            : "not-started",
      heatsPlayed,
      heatsTotal: format.heats.length,
      place: null,
      points: null,
    };

    if (stored && heatsPlayed > 0) {
      const team = stored.nations.indexOf(nation);
      const row = classifyEvent(format, stored.heats).find((item) => item.team === team)!;
      game.place = eventPlaces(format, stored.heats).order.indexOf(team) + 1;
      game.points = row.points;
      stats.events++;
      stats.points += row.points;
      stats.heats += row.rides;
      for (let i = 0; i < 3; i++) stats.places[i]! += row.places[i]!;
    }
    games.push(game);
  }

  const place = competitionPlaces(input).find((item) => item.nation === nation);
  if (place) stats.place = String(place.place);
  return { stats, games };
}
