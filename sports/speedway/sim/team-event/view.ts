import { NATIONS } from "@/sports/speedway/data/season";
import type { Helmet, Surface, Weather } from "@/sports/speedway/engine/v1";
import { overall, surfaceOf } from "@/sports/speedway/engine/v1";
import {
  classifyEvent,
  eventPlaces,
  eventGateChoices,
  eventShirtNumber,
  eventSquadSize,
  eventStarts,
  eventHelmet,
  getEventFormat,
  type EventPlayedHeat,
} from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent, TeamEventFixture } from "@/sports/speedway/types/team-event";
import { RIDER_BY_ID } from "../match-setup";
import { eligibleRiders, squadKindOf } from "../national-squad";
import { participantOf } from "../participants";
import { eventSetupOf } from "./setup";
import type { TeamEventTag } from "./ids";
import { seasonMap } from "@/sports/speedway/data/current-season";

/**
 * What the match page shows, built from a stored match (or from a preview of one that has not started).
 * Pure: no I/O, no React. scripts/check-team-event-match.ts tests this file.
 */

const NATION_BY_CODE = seasonMap(() => NATIONS.map((nation) => [nation.code, nation]));

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
export const ordinal = (n: number) => ORDINAL[n - 1] ?? `${n}th`;

export type EventMatchStatus = "not-started" | "in-progress" | "finished";

export type EventTeamView = {
  /** Index in the match: 0 = team A (fours) or pair 1 (pairs). */
  index: number;
  /** "A".."D" in fours, "1".."8" in pairs. */
  label: string;
  code: string;
  name: string;
  color: string;
};

export type EventStartView = {
  gate: number;
  helmet: Helmet;
  /** Team index, null while the heat waits for a ranking (pairs 29 and 30). */
  team: number | null;
  code: string | null;
  color: string | null;
  /** Null while the rider is not known yet (a heat that waits for a ranking). */
  riderId: string | null;
  firstName: string;
  lastName: string;
  /** Shirt number, null while the rider is not known. */
  number: number | null;
  /** Where the rider comes from, shown instead of a name ("3rd in team after heat 16"). */
  label: string;
  time: number | null;
  position: number | null;
  points: number | null;
  substitution: "normal" | "tactic" | null;
};

export type EventSubstituteView = {
  riderId: string;
  firstName: string;
  lastName: string;
  /** Shirt number of the substitute (his own seat). */
  number: number;
  kind: "normal" | "tactic";
  allowed: boolean;
  /** Why it is not allowed; null when allowed. */
  hint: string | null;
};

/** One gate of a heat that can still be changed: who is planned, who comes in, who could. */
export type EventGateChangeView = {
  gate: number;
  plannedRiderId: string;
  plannedName: string;
  current: { riderId: string; kind: "normal" | "tactic" } | null;
  choices: EventSubstituteView[];
};

export type EventHeatView = {
  number: number;
  title: string;
  played: boolean;
  source: "sim" | "set" | null;
  /** Winner's time; null when not played or set by hand. */
  winnerTime: number | null;
  nominated: boolean;
  starts: EventStartView[];
  /** Cumulative team points after this heat in gate order; null when unplayed or team unknown. */
  totals: (number | null)[];
  /** Per gate, who may replace the planned rider. Null when the heat is ridden or its riders are not known yet. */
  change: EventGateChangeView[] | null;
};

export type EventStandingView = {
  team: number;
  position: number;
  points: number;
  rides: number;
  /** Number of 1st, 2nd and 3rd places. */
  places: [number, number, number];
};

export type EventSquadRiderView = {
  /** Seat in the squad: 1 = first starter, the last one is the reserve. */
  slot: number;
  number: number;
  reserve: boolean;
  riderId: string;
  firstName: string;
  lastName: string;
  age: number;
  overall: number;
};

export type EventCandidateView = {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  overall: number;
};

export type EventSquadView = {
  team: EventTeamView;
  riders: EventSquadRiderView[];
  /** Everybody of the nation who may ride in this match (juniors only in the junior competitions). */
  candidates: EventCandidateView[];
};

export type EventRiderRunView = {
  heat: number;
  points: number;
  substitution: "normal" | "tactic" | null;
};

export type EventRiderView = {
  riderId: string;
  /** Team index in the match. */
  team: number;
  code: string;
  color: string;
  number: number;
  slot: number;
  reserve: boolean;
  firstName: string;
  lastName: string;
  age: number;
  overall: number;
  /** Points scored in this match (all heats, also the nominated ones). */
  points: number;
  rides: number;
  /** Number of 1st, 2nd and 3rd places. */
  places: [number, number, number];
  /** Starts of this rider in heat order (all heats, including nominated and extra ones). */
  runs: EventRiderRunView[];
};

export type EventMatchView = {
  id: string;
  tag: TeamEventTag | `tournaments-${"regio" | "fours" | "pairs"}`;
  competition: "fours" | "pairs" | "regio";
  category: "senior" | "junior";
  /** "Nation Fours", "Nation Junior Pairs". */
  title: string;
  /** Stage of the competition: "Semifinal 1". */
  label: string;
  matchFormat: TeamEventFixture["matchFormat"];
  host: { code: string; name: string };
  track: { name: string; trackLength: number; surface: Surface };
  weather: Weather | null;
  status: EventMatchStatus;
  heatsPlayed: number;
  heatsTotal: number;
  /** Number of the heat that can be ridden next, null when the match is finished or cannot start. */
  nextHeat: number | null;
  /** Points for places 1-4 in a heat (shown by the Set form). */
  heatPoints: number[];
  /** Why the match cannot be taken back or reset (a later match has started), else null. Set by the api. */
  locked: string | null;
  /** A match of a finished season (History): no test tools and no editing. */
  readOnly: boolean;
  /** How many of the best teams go on to the next stage (2 in a Fours semifinal, else 0). */
  advancing: number;
  /** Teams by index; null while the match waits for earlier matches. */
  teams: EventTeamView[] | null;
  /** Squads by team index; null while the match waits for earlier matches. Editable until heat 1 is ridden. */
  squads: EventSquadView[] | null;
  /** Every rider of the squads with his result in this match; empty while the match waits for earlier matches. */
  riders: EventRiderView[];
  /** Captions of the places the match waits for ("1st of Semifinal 1"), only when `teams` is null. */
  waitingFor: string[];
  standings: EventStandingView[];
  heats: EventHeatView[];
};

const TEAM_LABELS: Record<TeamEventFixture["matchFormat"], readonly string[] | null> = {
  "four-team": ["A", "B", "C", "D"],
  "regio-4team": ["I", "II", "III", "IV"],
  "pairs-6": ["A", "B", "C", "D", "E", "F"],
  "pairs-8": null,
};

export const teamLabel = (matchFormat: TeamEventFixture["matchFormat"], index: number) =>
  TEAM_LABELS[matchFormat]?.[index] ?? String(index + 1);

const competitionOf = (tag: TeamEventTag): "fours" | "pairs" =>
  tag.endsWith("fours") ? "fours" : "pairs";

export const eventTitle = (tag: TeamEventTag) =>
  `Nation ${tag.includes("-junior-") ? "Junior " : ""}${competitionOf(tag) === "fours" ? "Fours" : "Pairs"}`;

/** Captions of the places a stage waits for, from the fixtures of its competition. */
function waitingCaptions(
  fixture: TeamEventFixture,
  fixtures: readonly TeamEventFixture[],
): string[] {
  const labelOf = new Map(fixtures.map((f) => [f.stage, f.label]));
  return fixture.slots.map((slot) =>
    "nation" in slot
      ? slot.nation
      : `${ordinal(slot.place)} of ${labelOf.get(slot.stage) ?? slot.stage}`,
  );
}

/** Title of a heat: "Heat 5", the extra heats of pairs say what they are for. */
function heatTitle(number: number, def: ReturnType<typeof getEventFormat>["heats"][number]) {
  const places = def.gates.flatMap((gate) => ("place" in gate ? [gate.place] : []));
  if (places.length !== 4) return `Heat ${number}`;
  const best = Math.min(...places);
  return `Heat ${number} · ${best === 1 ? "Final" : `${ordinal(best)} place`}`;
}

/** What differs between a nation match and a club (Regio) match. */
export type MatchViewContext = {
  /** What the engine needs: id, format, host and competition. */
  fixture: Parameters<typeof eventSetupOf>[1] & { matchFormat: TeamEventFixture["matchFormat"] };
  head: Pick<
    EventMatchView,
    "tag" | "competition" | "category" | "title" | "label" | "host" | "track" | "advancing"
  >;
  /** A team by the ref kept in the stored match (nation code or club id). */
  teamOf: (ref: string) => Pick<EventTeamView, "code" | "name" | "color">;
  /** Everybody who may ride for the team in this match. */
  candidatesOf: (ref: string) => EventCandidateView[];
  /** Captions of the places the match waits for. */
  waitingFor: string[];
  /** Rider by id. Default: the riders of the current season; History passes the riders of its season. */
  riderOf?: (id: string) => RiderOfView | undefined;
};

type RiderOfView = NonNullable<ReturnType<typeof RIDER_BY_ID.get>>;

/** Context of a Nation Fours / Pairs match. */
function nationContext(
  fixture: TeamEventFixture,
  fixtures: readonly TeamEventFixture[],
): MatchViewContext {
  const tag = fixture.competitionId;
  const host = NATION_BY_CODE.get(fixture.host);
  const stadium = participantOf(tag, fixture.host)?.stadium;
  if (!host || !stadium) throw new Error(`Unknown host ${fixture.host} in ${fixture.id}`);

  return {
    fixture,
    head: {
      tag,
      competition: competitionOf(tag),
      category: fixture.juniors === "only" ? "junior" : "senior",
      title: eventTitle(tag),
      label: fixture.label,
      host: { code: host.code, name: host.name },
      track: {
        name: stadium.name,
        trackLength: stadium.trackLength,
        surface: surfaceOf(stadium.surface),
      },
      advancing: fixture.matchFormat === "four-team" && fixture.stage !== "final" ? 2 : 0,
    },
    teamOf: (code) => {
      const nation = NATION_BY_CODE.get(code);
      return { code, name: nation?.name ?? code, color: nation?.color ?? "#64748b" };
    },
    candidatesOf: (code) =>
      eligibleRiders(code, squadKindOf(tag)).map((rider) => ({
        id: rider.id,
        firstName: rider.firstName,
        lastName: rider.lastName,
        age: rider.age,
        overall: Math.round(overall(rider)),
      })),
    waitingFor: waitingCaptions(fixture, fixtures),
  };
}

/**
 * The page data of one nation match.
 * - `stored` = a match that has started (or a fresh one for a preview of a match that has not: no heats).
 * - `null` = the nations are not known yet.
 */
export function buildEventMatchView(
  fixture: TeamEventFixture,
  stored: StoredTeamEvent | null,
  fixtures: readonly TeamEventFixture[],
): EventMatchView {
  return buildMatchView(nationContext(fixture, fixtures), stored);
}

/** The page data of a match of more than two teams. */
export function buildMatchView(
  context: MatchViewContext,
  stored: StoredTeamEvent | null,
): EventMatchView {
  const { fixture } = context;
  const format = getEventFormat(fixture.matchFormat);

  const base = {
    ...context.head,
    id: fixture.id,
    matchFormat: fixture.matchFormat,
    heatsTotal: format.heats.length,
    heatPoints: [...format.pointsByPosition],
    locked: null,
    readOnly: false,
  };
  const riderOf = context.riderOf ?? ((id: string) => RIDER_BY_ID.get(id));

  if (!stored) {
    return {
      ...base,
      weather: null,
      status: "not-started",
      heatsPlayed: 0,
      nextHeat: null,
      teams: null,
      squads: null,
      riders: [],
      waitingFor: context.waitingFor,
      standings: [],
      heats: [],
    };
  }

  // Only the heats that are not ridden need the engine setup (who starts, who may replace whom).
  let setupCache: ReturnType<typeof eventSetupOf> | undefined;
  const setupOf = () => (setupCache ??= eventSetupOf(stored, fixture));
  const played = stored.heats as EventPlayedHeat[];

  const teams = stored.nations.map((ref, index): EventTeamView => ({
    index,
    label: teamLabel(fixture.matchFormat, index),
    ...context.teamOf(ref),
  }));

  const size = eventSquadSize(format);
  const squads = teams.map((team): EventSquadView => ({
    team,
    riders: stored.squads[team.index]!.map((riderId, i): EventSquadRiderView => {
      const rider = riderOf(riderId);
      return {
        slot: i + 1,
        number: eventShirtNumber(format, team.index, i + 1),
        reserve: i + 1 === size,
        riderId,
        firstName: rider?.firstName ?? "?",
        lastName: rider?.lastName ?? riderId,
        age: rider?.age ?? 0,
        overall: rider ? Math.round(overall(rider)) : 0,
      };
    }),
    candidates: context.candidatesOf(stored.nations[team.index]!),
  }));

  /** Shirt number of a rider: his own seat in the squad, so a substitute wears his own number. */
  const numberOf = (team: number, riderId: string) => {
    const slot = stored.squads[team]!.indexOf(riderId) + 1;
    return slot > 0 ? eventShirtNumber(format, team, slot) : null;
  };

  const runningTeamPoints = Array<number>(format.teams).fill(0);

  const heats = format.heats.map((def, i): EventHeatView => {
    const number = i + 1;
    const title = heatTitle(number, def);
    const done = played[i];

    if (done) {
      for (let t = 0; t < format.teams; t++) {
        runningTeamPoints[t]! += done.teamPoints[t] ?? 0;
      }
      return {
        number,
        title,
        played: true,
        source: done.source,
        winnerTime: done.time,
        nominated: done.nominated,
        change: null,
        totals: done.riders.map((r) => runningTeamPoints[r.team] ?? null),
        starts: done.riders.map((r): EventStartView => {
          const rider = riderOf(r.riderId);
          return {
            gate: r.gate,
            helmet: r.helmet,
            team: r.team,
            code: teams[r.team]!.code,
            color: teams[r.team]!.color,
            riderId: r.riderId,
            firstName: rider?.firstName ?? "?",
            lastName: rider?.lastName ?? r.riderId,
            number: numberOf(r.team, r.riderId),
            label: "",
            time: r.time,
            position: r.position,
            points: r.points,
            substitution: r.substitution ?? null,
          };
        }),
      };
    }

    // Not ridden. A nominated heat whose ranking is not complete yet only says where its riders come from.
    const waits = def.rankAfter !== undefined && played.length < def.rankAfter;
    const starts = waits ? null : eventStarts(setupOf(), played, number);

    return {
      number,
      title,
      played: false,
      source: null,
      winnerTime: null,
      nominated: def.rankAfter !== undefined,
      totals: def.gates.map(() => null),
      change: starts
        ? def.gates.map((_, g): EventGateChangeView => {
            const { planned, choices } = eventGateChoices(setupOf(), played, number, g + 1);
            const nameOf = (id: string) => {
              const rider = riderOf(id);
              return rider ? `${rider.firstName} ${rider.lastName}` : id;
            };
            const plannedRiderId = stored.squads[planned.team]![planned.slot - 1]!;
            const sub = starts[g]!.substitute;
            return {
              gate: g + 1,
              plannedRiderId,
              plannedName: nameOf(plannedRiderId),
              current: sub ? { riderId: sub.rider.id, kind: sub.kind } : null,
              choices: choices.map((choice): EventSubstituteView => {
                const rider = riderOf(choice.rider.id);
                return {
                  riderId: choice.rider.id,
                  firstName: rider?.firstName ?? "?",
                  lastName: rider?.lastName ?? choice.rider.id,
                  number: eventShirtNumber(format, planned.team, choice.slot),
                  kind: choice.kind,
                  allowed: choice.check.ok,
                  hint: choice.check.ok ? null : choice.check.error,
                };
              }),
            };
          })
        : null,
      starts: def.gates.map((gate, g): EventStartView => {
        const empty = {
          gate: g + 1,
          helmet: eventHelmet(format, g + 1, "team" in gate ? gate.team : undefined),
          time: null,
          position: null,
          points: null,
          substitution: null,
        };
        const start = starts?.[g];
        if (start) {
          const riderId = start.substitute?.rider.id ?? stored.squads[start.team]![start.slot - 1]!;
          const rider = riderOf(riderId);
          return {
            ...empty,
            team: start.team,
            code: teams[start.team]!.code,
            color: teams[start.team]!.color,
            riderId,
            firstName: rider?.firstName ?? "?",
            lastName: rider?.lastName ?? riderId,
            number: numberOf(start.team, riderId),
            label: "",
            substitution: start.substitute?.kind ?? null,
          };
        }
        const after = `after heat ${def.rankAfter}`;
        if ("rank" in gate) {
          const team = teams[gate.team]!;
          return {
            ...empty,
            team: gate.team,
            code: team.code,
            color: team.color,
            riderId: null,
            firstName: "",
            lastName: "",
            number: null,
            label: `${ordinal(gate.rank)} in team ${after}`,
          };
        }
        return {
          ...empty,
          team: null,
          code: null,
          color: null,
          riderId: null,
          firstName: "",
          lastName: "",
          number: null,
          label: `Pair in ${ordinal("place" in gate ? gate.place : 0)} place ${after}`,
        };
      }),
    };
  });

  const finished = played.length >= format.heats.length;
  // Final places: the extra heats of pairs overrule the table for places 1-4.
  const { order } = eventPlaces(format, played);
  const table = classifyEvent(format, played)
    .map((row) => ({ ...row, position: order.indexOf(row.team) + 1 }))
    .sort((a, b) => a.position - b.position);

  // Results of every rider, from the heats above (a substitute scores for himself).
  const stats = new Map<
    string,
    {
      points: number;
      rides: number;
      places: [number, number, number];
      runs: EventRiderRunView[];
    }
  >();
  for (const heat of heats) {
    if (!heat.played) continue;
    for (const start of heat.starts) {
      if (!start.riderId) continue;
      const row = stats.get(start.riderId) ?? {
        points: 0,
        rides: 0,
        places: [0, 0, 0],
        runs: [],
      };
      const pts = start.points ?? 0;
      row.points += pts;
      row.rides += 1;
      if (start.position !== null && start.position <= 3) row.places[start.position - 1]! += 1;
      row.runs.push({
        heat: heat.number,
        points: pts,
        substitution: start.substitution,
      });
      stats.set(start.riderId, row);
    }
  }
  const riders = squads.flatMap((squad) =>
    squad.riders.map((rider): EventRiderView => ({
      riderId: rider.riderId,
      team: squad.team.index,
      code: squad.team.code,
      color: squad.team.color,
      number: rider.number,
      slot: rider.slot,
      reserve: rider.reserve,
      firstName: rider.firstName,
      lastName: rider.lastName,
      age: rider.age,
      overall: rider.overall,
      ...(stats.get(rider.riderId) ?? {
        points: 0,
        rides: 0,
        places: [0, 0, 0] as [number, number, number],
        runs: [],
      }),
    })),
  );

  return {
    ...base,
    weather: stored.weather,
    status: finished ? "finished" : played.length > 0 ? "in-progress" : "not-started",
    heatsPlayed: played.length,
    nextHeat: finished ? null : played.length + 1,
    teams,
    squads,
    riders,
    waitingFor: [],
    standings: table.map((row) => ({
      team: row.team,
      position: row.position,
      points: row.points,
      rides: row.rides,
      places: [row.places[0], row.places[1], row.places[2]],
    })),
    heats,
  };
}

/** Fastest played heat (shortest `winnerTime`), or null when no heat has a recorded time. */
export function eventFastestHeat(
  match: EventMatchView,
): { heat: number; time: number; winner: EventStartView } | null {
  let best: { heat: number; time: number; winner: EventStartView } | null = null;
  for (const heat of match.heats) {
    if (!heat.played || heat.winnerTime === null) continue;
    const winner = heat.starts.find((s) => s.position === 1);
    if (!winner) continue;
    if (!best || heat.winnerTime < best.time) {
      best = { heat: heat.number, time: heat.winnerTime, winner };
    }
  }
  return best;
}
