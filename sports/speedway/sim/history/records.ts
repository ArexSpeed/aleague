/**
 * Records of one competition over all finished seasons. Pure: no I/O.
 * A new record = one new entry of RECORDS; the page shows every record that has something to list.
 */

import { buildMedalTable, type PlaceEntry } from "./medals";
import { stageLabel } from "./stage-label";
import type { PastMatch, PastStage } from "./types";

export type RecordData = {
  places: PlaceEntry[];
  matches: PastMatch[];
  stages: PastStage[];
  /** One rider in one two-sided match. */
  riderGames: { season: string; riderId: string; matchId: string; points: number; bonus: number }[];
  /** Season numbers of a rider in a competition with teams. */
  teamLines: {
    season: string;
    riderId: string;
    heats: number;
    points: number;
    avgHeat: number;
  }[];
  /** Season numbers of a rider in an individual competition. */
  individualLines: {
    season: string;
    riderId: string;
    points: number;
    wins: number;
    podiums: number;
  }[];
};

export type RecordEntry = {
  /** What the entries are ordered by, the biggest first. */
  value: number;
  /** The value as shown, e.g. "14+1" or "2.750". */
  text: string;
  holderId: string;
  holder: "team" | "rider";
  /** Missing for the records counted over all seasons. */
  season?: string;
  /** Set when the record was made in a match. */
  match?: PastMatch;
  /** Extra line, e.g. the round of a tournament. */
  note?: string;
};

export type HistoryRecord = { id: string; label: string; entries: RecordEntry[] };

type Definition = {
  id: string;
  label: string;
  entries: (data: RecordData) => RecordEntry[];
};

const TOP = 3;

/** Sum of a number over all seasons, per rider. */
function career<T extends { riderId: string }>(
  lines: readonly T[],
  value: (line: T) => number,
): RecordEntry[] {
  const sums = new Map<string, number>();
  for (const line of lines) sums.set(line.riderId, (sums.get(line.riderId) ?? 0) + value(line));
  return [...sums]
    .filter(([, sum]) => sum > 0)
    .map(([holderId, sum]) => ({ value: sum, text: String(sum), holderId, holder: "rider" }));
}

/** One number of one season, per rider. */
function season<T extends { riderId: string; season: string }>(
  lines: readonly T[],
  value: (line: T) => number,
  text: (line: T) => string = (line) => String(value(line)),
): RecordEntry[] {
  return lines
    .filter((line) => value(line) > 0)
    .map((line) => ({
      value: value(line),
      text: text(line),
      holderId: line.riderId,
      holder: "rider",
      season: line.season,
    }));
}

/** Heats needed for the best average: half of what the busiest rider of that season rode. */
function minHeats(lines: RecordData["teamLines"]): Map<string, number> {
  const most = new Map<string, number>();
  for (const line of lines) {
    most.set(line.season, Math.max(most.get(line.season) ?? 0, line.heats));
  }
  return new Map([...most].map(([key, heats]) => [key, Math.ceil(heats / 2)]));
}

const titles =
  (holder: "team" | "rider") =>
  (data: RecordData): RecordEntry[] =>
    buildMedalTable(data.places)
      .filter((row) => row.gold > 0)
      .map((row) => ({
        value: row.gold,
        text: String(row.gold),
        holderId: row.holderId,
        holder,
      }));

/** Records of a competition with teams. */
const TEAM_RECORDS: Definition[] = [
  { id: "titles", label: "Most titles", entries: titles("team") },
  {
    id: "biggest-win",
    label: "Biggest win",
    entries: ({ matches }) =>
      matches
        .filter((match) => match.homeScore !== match.awayScore)
        .map((match) => {
          const margin = Math.abs(match.homeScore - match.awayScore);
          return {
            value: margin,
            text: `+${margin}`,
            holderId: match.homeScore > match.awayScore ? match.homeId : match.awayId,
            holder: "team",
            season: match.season,
            match,
          };
        }),
  },
  {
    id: "team-match-points",
    label: "Most team points in a match",
    entries: ({ matches }) =>
      matches.flatMap((match) =>
        [[match.homeId, match.homeScore] as const, [match.awayId, match.awayScore] as const].map(
          ([holderId, points]) => ({
            value: points,
            text: String(points),
            holderId,
            holder: "team" as const,
            season: match.season,
            match,
          }),
        ),
      ),
  },
  {
    id: "team-stage-points",
    label: "Most team points in a tournament heat stage",
    entries: ({ stages }) =>
      stages.flatMap((stage) =>
        stage.rows.map((row) => ({
          value: row.points,
          text: String(row.points),
          holderId: row.teamId,
          holder: "team" as const,
          season: stage.season,
          note: stageLabel(stage.id),
        })),
      ),
  },
  {
    id: "rider-match-points",
    label: "Most rider points in a match",
    entries: ({ riderGames, matches }) => {
      const byId = new Map(matches.map((match) => [`${match.season}/${match.id}`, match]));
      return riderGames.flatMap((game) => {
        const match = byId.get(`${game.season}/${game.matchId}`);
        if (!match) return [];
        return [
          {
            // Points with bonus decide, the text shows both.
            value: game.points + game.bonus,
            text: game.bonus ? `${game.points}+${game.bonus}` : String(game.points),
            holderId: game.riderId,
            holder: "rider" as const,
            season: game.season,
            match,
          },
        ];
      });
    },
  },
  {
    id: "rider-season-points",
    label: "Most rider points in a season",
    entries: ({ teamLines }) => season(teamLines, (line) => line.points),
  },
  {
    id: "rider-average",
    label: "Best average per heat (half of the season's heats or more)",
    entries: ({ teamLines }) => {
      const needed = minHeats(teamLines);
      return season(
        teamLines.filter((line) => line.heats >= needed.get(line.season)!),
        (line) => line.avgHeat,
        (line) => line.avgHeat.toFixed(3),
      );
    },
  },
  {
    id: "rider-career-points",
    label: "Most rider points all time",
    entries: ({ teamLines }) => career(teamLines, (line) => line.points),
  },
];

/** Records of an individual competition. */
const INDIVIDUAL_RECORDS: Definition[] = [
  { id: "titles", label: "Most titles", entries: titles("rider") },
  {
    id: "career-wins",
    label: "Most round wins all time",
    entries: ({ individualLines }) => career(individualLines, (line) => line.wins),
  },
  {
    id: "career-podiums",
    label: "Most round podiums all time",
    entries: ({ individualLines }) => career(individualLines, (line) => line.podiums),
  },
  {
    id: "career-points",
    label: "Most points all time",
    entries: ({ individualLines }) => career(individualLines, (line) => line.points),
  },
  {
    id: "season-points",
    label: "Most points in a season",
    entries: ({ individualLines }) => season(individualLines, (line) => line.points),
  },
  {
    id: "season-wins",
    label: "Most round wins in a season",
    entries: ({ individualLines }) => season(individualLines, (line) => line.wins),
  },
];

export function buildRecords(data: RecordData, type: "team" | "individual"): HistoryRecord[] {
  return (type === "team" ? TEAM_RECORDS : INDIVIDUAL_RECORDS).flatMap((definition) => {
    // Equal values: the older one first, it was there before.
    const entries = definition
      .entries(data)
      .sort((a, b) => b.value - a.value || Number(a.season ?? 0) - Number(b.season ?? 0))
      .slice(0, TOP);
    return entries.length > 0 ? [{ id: definition.id, label: definition.label, entries }] : [];
  });
}
