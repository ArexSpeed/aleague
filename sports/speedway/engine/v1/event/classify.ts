import type { EngineRider } from "../types";
import type { EventFormat } from "./format";
import type { EventPlayedHeat } from "./types";

type Places = [number, number, number, number];

type Tally = { points: number; places: Places };

/** Ranks of the riders of one team who ride the planned heats (slots 1..startersPerTeam), best first. */
export function rankEventTeam(
  format: EventFormat,
  heats: readonly EventPlayedHeat[],
  team: number,
  squad: readonly EngineRider[],
  statusCounts: ReadonlyMap<string, number> = new Map(),
): number[] {
  const tally = new Map<string, Tally>();
  for (const heat of heats) {
    for (const r of heat.riders) {
      if (r.team !== team) continue;
      const t = tally.get(r.riderId) ?? { points: 0, places: [0, 0, 0, 0] };
      t.points += r.points;
      t.places[r.position - 1]!++;
      tally.set(r.riderId, t);
    }
  }

  const empty: Tally = { points: 0, places: [0, 0, 0, 0] };
  const slots = Array.from(
    { length: Math.min(format.startersPerTeam, squad.length) },
    (_, i) => i + 1,
  );

  // Everything is counted by rider id: a substitute scores for himself, never for the rider he replaced.
  return slots.sort((a, b) => {
    const idA = squad[a - 1]!.id;
    const idB = squad[b - 1]!.id;
    const x = tally.get(idA) ?? empty;
    const y = tally.get(idB) ?? empty;
    if (y.points !== x.points) return y.points - x.points;
    for (let p = 0; p < 4; p++) {
      if (y.places[p] !== x.places[p]) return y.places[p]! - x.places[p]!;
    }
    const statuses = (statusCounts.get(idA) ?? 0) - (statusCounts.get(idB) ?? 0);
    return statuses || a - b;
  });
}

export type TeamStanding = {
  team: number;
  /** 1 = best. */
  position: number;
  /** Points of the heats 1..tableHeats. */
  points: number;
  /** Rides of the team's riders in those heats. */
  rides: number;
  /** Number of 1st, 2nd, 3rd and 4th places of the team's riders. */
  places: Places;
  /** Statuses of a heat not finished (the engine has none yet, `statusCounts` is by rider id). */
  statuses: number;
};

type Row = Omit<TeamStanding, "position">;

/**
 * Team table after the given heats (only 1..tableHeats count). Teams with equal points are ordered by
 * `format.tieBreak`, the last resort is the team index (letter or pair number), so the order is always strict.
 */
export function classifyEvent(
  format: EventFormat,
  heats: readonly EventPlayedHeat[],
  statusCounts: ReadonlyMap<string, number> = new Map(),
): TeamStanding[] {
  const counted = heats.slice(0, format.tableHeats);
  const rows: Row[] = Array.from({ length: format.teams }, (_, team) => ({
    team,
    points: 0,
    rides: 0,
    places: [0, 0, 0, 0],
    statuses: 0,
  }));

  const seen = new Set<string>();
  for (const heat of counted) {
    for (const r of heat.riders) {
      const row = rows[r.team]!;
      row.points += r.points;
      row.rides++;
      row.places[r.position - 1]!++;
      const key = `${r.team}:${r.riderId}`;
      if (!seen.has(key)) {
        seen.add(key);
        row.statuses += statusCounts.get(r.riderId) ?? 0;
      }
    }
  }

  // Position of a team's rider in the last heat of the match (only when it has been ridden).
  const lastHeat = heats.length === format.heats.length ? heats[heats.length - 1] : undefined;
  const lastHeatPosition = (team: number) =>
    lastHeat?.riders.find((r) => r.team === team)?.position ?? 5;

  /** Points in the heats between the tied teams only. */
  const directPoints = (group: readonly Row[]) => {
    const members = new Set(group.map((row) => row.team));
    const points = new Map<number, number>(group.map((row) => [row.team, 0]));
    for (const heat of counted) {
      const inHeat = new Set(heat.riders.map((r) => r.team));
      if (![...inHeat].every((team) => members.has(team))) continue;
      for (const r of heat.riders) points.set(r.team, points.get(r.team)! + r.points);
    }
    return points;
  };

  /** Splits tied teams by their direct points; a part that is still level is split again on its own heats. */
  const byDirectHeats = (group: Row[]): Row[] => {
    const direct = directPoints(group);
    const sorted = [...group].sort((a, b) => direct.get(b.team)! - direct.get(a.team)!);
    const levels: Row[][] = [];
    for (const row of sorted) {
      const last = levels[levels.length - 1];
      if (last && direct.get(last[0]!.team) === direct.get(row.team)) last.push(row);
      else levels.push([row]);
    }
    if (levels.length === 1) {
      return sorted.sort((a, b) => b.places[0] - a.places[0] || a.team - b.team);
    }
    return levels.flatMap((level) => (level.length > 1 ? byDirectHeats(level) : level));
  };

  const breakTie = (group: Row[]): Row[] => {
    if (format.tieBreak === "direct-heats") return byDirectHeats(group);
    if (format.tieBreak === "leaders-heat") {
      return group.sort(
        (a, b) =>
          b.places[0] - a.places[0] ||
          b.places[1] - a.places[1] ||
          b.places[2] - a.places[2] ||
          a.places[3] - b.places[3] ||
          a.statuses - b.statuses ||
          lastHeatPosition(a.team) - lastHeatPosition(b.team) ||
          a.team - b.team,
      );
    }
    const direct = directPoints(group);
    return group.sort(
      (a, b) =>
        direct.get(b.team)! - direct.get(a.team)! ||
        b.places[0] - a.places[0] ||
        b.places[1] - a.places[1] ||
        b.places[2] - a.places[2] ||
        a.team - b.team,
    );
  };

  const byPoints = [...rows].sort((a, b) => b.points - a.points || a.team - b.team);
  const ordered: Row[] = [];
  for (let i = 0; i < byPoints.length;) {
    let j = i;
    while (j < byPoints.length && byPoints[j]!.points === byPoints[i]!.points) j++;
    const group = byPoints.slice(i, j);
    ordered.push(...(group.length > 1 ? breakTie(group) : group));
    i = j;
  }
  return ordered.map((row, index) => ({ ...row, position: index + 1 }));
}

/**
 * Final places of the match, best first (team indexes). The table decides every place, except the places
 * played in extra heats (pairs: heat 29 for 3rd, heat 30 for 1st): the winner of such a heat takes the better
 * of the two places the heat was ridden for. `complete` is false until every heat is ridden.
 */
export function eventPlaces(
  format: EventFormat,
  heats: readonly EventPlayedHeat[],
  statusCounts: ReadonlyMap<string, number> = new Map(),
): { order: number[]; complete: boolean } {
  const order = classifyEvent(format, heats, statusCounts).map((row) => row.team);
  const complete = heats.length >= format.heats.length;

  for (let number = format.tableHeats + 1; number <= format.heats.length; number++) {
    const heat = heats[number - 1];
    const [first, second] = format.heats[number - 1]!.gates;
    if (!heat || !("place" in first) || !("place" in second)) continue;

    const teams = [...new Set(heat.riders.map((r) => r.team))];
    const [winner, loser] =
      heat.teamPoints[teams[0]!]! > heat.teamPoints[teams[1]!]! ? teams : [teams[1]!, teams[0]!];
    order[Math.min(first.place, second.place) - 1] = winner!;
    order[Math.max(first.place, second.place) - 1] = loser!;
  }
  return { order, complete };
}
