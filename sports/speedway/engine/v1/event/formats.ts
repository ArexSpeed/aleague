import type { EventFormat, EventGate, EventHeatDef } from "./format";

/** Shirt numbers of the gates A-D of one heat. */
type ShirtRow = readonly [number, number, number, number];

/** A planned rider from a shirt number: starters are numbered team by team. */
const seat =
  (startersPerTeam: number) =>
  (shirt: number): EventGate => ({
    team: Math.floor((shirt - 1) / startersPerTeam),
    slot: ((shirt - 1) % startersPerTeam) + 1,
  });

const plannedHeats = (startersPerTeam: number, rows: readonly ShirtRow[]): EventHeatDef[] =>
  rows.map((row) => ({
    gates: row.map(seat(startersPerTeam)) as unknown as EventHeatDef["gates"],
  }));

/**
 * docs/match-format/four-team.md, heats 1-16. Four teams A-D (index 0-3) with 4 starters each:
 * shirts 1-4 = A, 5-8 = B, 9-12 = C, 13-16 = D.
 */
const FOUR_TEAM_TABLE: readonly ShirtRow[] = [
  [1, 5, 9, 13],
  [14, 10, 6, 2],
  [7, 3, 15, 11],
  [12, 16, 4, 8],
  [5, 1, 14, 10],
  [9, 13, 2, 6],
  [3, 7, 11, 15],
  [16, 12, 8, 4],
  [10, 14, 1, 5],
  [6, 2, 13, 9],
  [15, 11, 7, 3],
  [4, 8, 12, 16],
  [13, 9, 5, 1],
  [2, 6, 10, 14],
  [11, 15, 3, 7],
  [8, 4, 16, 12],
];

/** Heats 17-20: the rider ranked 4th, 3rd, 2nd and 1st inside each team after heat 16. Team index per gate. */
const rankedHeat = (
  rank: number,
  teams: readonly [number, number, number, number],
): EventHeatDef => ({
  rankAfter: 16,
  gates: teams.map((team) => ({ team, rank })) as unknown as EventHeatDef["gates"],
});

/** Four teams of four riders and a reserve, 20 heats. Nation Fours, Nation Junior Fours (later club Fours and Regio). */
export const FOUR_TEAM: EventFormat = {
  id: "four-team",
  teams: 4,
  startersPerTeam: 4,
  helmets: "team",
  heats: [
    ...plannedHeats(4, FOUR_TEAM_TABLE),
    rankedHeat(4, [0, 3, 2, 1]),
    rankedHeat(3, [1, 2, 3, 0]),
    rankedHeat(2, [2, 1, 0, 3]),
    rankedHeat(1, [3, 0, 1, 2]),
  ],
  pointsByPosition: [3, 2, 1, 0],
  tableHeats: 20,
  tieBreak: "leaders-heat",
  substitutions: {
    reserveMaxHeats: 5,
    tactical: { trailingBy: 6, fromHeat: 5, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
};

/**
 * docs/match-format/pairs-8.md, heats 1-28. Eight pairs (index 0-7) with 2 starters each:
 * pair n has shirts 2n-1 and 2n, reserves are 17-24. Pair order in a heat: tracks A and C the first pair,
 * B and D the second.
 */
const PAIRS_8_TABLE: readonly ShirtRow[] = [
  [1, 3, 2, 4],
  [5, 7, 6, 8],
  [9, 11, 10, 12],
  [13, 15, 14, 16],
  [7, 1, 8, 2],
  [3, 5, 4, 6],
  [15, 9, 16, 10],
  [11, 13, 12, 14],
  [1, 5, 2, 6],
  [7, 3, 8, 4],
  [9, 13, 10, 14],
  [15, 11, 16, 12],
  [9, 1, 10, 2],
  [3, 11, 4, 12],
  [13, 5, 14, 6],
  [7, 15, 8, 16],
  [1, 11, 2, 12],
  [9, 3, 10, 4],
  [5, 15, 6, 16],
  [13, 7, 14, 8],
  [13, 1, 14, 2],
  [3, 15, 4, 16],
  [5, 9, 6, 10],
  [11, 7, 12, 8],
  [1, 15, 2, 16],
  [13, 3, 14, 4],
  [11, 5, 12, 6],
  [7, 9, 8, 10],
];

/** An extra heat of two pairs from the table after `rankAfter` heats: the higher placed pair on tracks A and C. */
const extraHeat = (higher: number, lower: number, rankAfter: number): EventHeatDef => ({
  rankAfter,
  gates: [
    { place: higher, slot: 1 },
    { place: lower, slot: 1 },
    { place: higher, slot: 2 },
    { place: lower, slot: 2 },
  ],
});

/** Eight pairs, 28 heats (every pair meets every other once) and two extra heats: for 3rd and for 1st place. */
export const PAIRS_8: EventFormat = {
  id: "pairs-8",
  teams: 8,
  startersPerTeam: 2,
  helmets: "gate",
  heats: [...plannedHeats(2, PAIRS_8_TABLE), extraHeat(3, 4, PAIRS_8_TABLE.length), extraHeat(1, 2, PAIRS_8_TABLE.length)],
  pointsByPosition: [4, 3, 2, 0],
  tableHeats: 28,
  tieBreak: "direct-meetings",
  substitutions: {
    reserveMaxHeats: 5,
    tactical: null,
    // 7 table heats and an extra heat.
    maxHeatsPerRider: 8,
    maxHeatsPerRiderWithTactical: 8,
    tacticalPointsMultiplier: 1,
  },
};

/**
 * docs/match-format/regio-4team.md. Four clubs I-IV (index 0-3) with 4 starters each (shirts 1-16),
 * reserves 17-20. Every heat is two riders of one club against two riders of another.
 */
const REGIO_TABLE: readonly ShirtRow[] = [
  [5, 1, 6, 2],
  [11, 15, 12, 16],
  [13, 7, 14, 8],
  [3, 9, 4, 10],
  [9, 5, 10, 6],
  [1, 13, 2, 14],
  [7, 11, 8, 12],
  [15, 3, 16, 4],
  [14, 10, 13, 9],
  [12, 2, 11, 1],
  [6, 16, 5, 15],
  [4, 8, 3, 7],
  [4, 16, 1, 13],
  [12, 2, 9, 3],
  [8, 10, 5, 11],
  [14, 6, 15, 7],
  [16, 12, 13, 9],
  [6, 4, 7, 1],
];

/** Club Regio: 18 heats, no nominated heats and no tactical substitution. */
export const REGIO_4TEAM: EventFormat = {
  id: "regio-4team",
  teams: 4,
  startersPerTeam: 4,
  helmets: "team",
  heats: plannedHeats(4, REGIO_TABLE),
  pointsByPosition: [3, 2, 1, 0],
  tableHeats: 18,
  tieBreak: "direct-heats",
  substitutions: {
    reserveMaxHeats: 5,
    tactical: null,
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 5,
    tacticalPointsMultiplier: 1,
  },
};

/**
 * docs/match-format/pairs-6.md, heats 1-15. Six pairs A-F (index 0-5) with 2 starters each:
 * shirts 1-2 = A, 3-4 = B and so on, reserves 13-18. Shirt numbers per gate as in the document.
 */
const PAIRS_6_TABLE: readonly ShirtRow[] = [
  [1, 3, 2, 4],
  [5, 7, 6, 8],
  [11, 9, 12, 10],
  [5, 1, 6, 2],
  [9, 3, 10, 4],
  [11, 7, 12, 8],
  [1, 7, 2, 8],
  [9, 5, 10, 6],
  [11, 3, 12, 4],
  [5, 11, 6, 12],
  [1, 9, 2, 10],
  [7, 3, 8, 4],
  [7, 9, 8, 10],
  [5, 3, 6, 4],
  [11, 1, 12, 2],
];

/** Six pairs, 15 heats (every pair meets every other once) and two extra heats: for 3rd and for 1st place. */
export const PAIRS_6: EventFormat = {
  id: "pairs-6",
  teams: 6,
  startersPerTeam: 2,
  helmets: "gate",
  heats: [
    ...plannedHeats(2, PAIRS_6_TABLE),
    extraHeat(3, 4, PAIRS_6_TABLE.length),
    extraHeat(1, 2, PAIRS_6_TABLE.length),
  ],
  pointsByPosition: [4, 3, 2, 0],
  tableHeats: 15,
  tieBreak: "direct-meetings",
  substitutions: {
    reserveMaxHeats: 5,
    tactical: null,
    // 5 table heats and an extra heat.
    maxHeatsPerRider: 6,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
};

export const EVENT_FORMATS: Record<string, EventFormat> = {
  [PAIRS_6.id]: PAIRS_6,
  [FOUR_TEAM.id]: FOUR_TEAM,
  [PAIRS_8.id]: PAIRS_8,
  [REGIO_4TEAM.id]: REGIO_4TEAM,
};

export function getEventFormat(id: string): EventFormat {
  const format = EVENT_FORMATS[id];
  if (!format) {
    throw new Error(
      `Unknown event format "${id}". Known formats: ${Object.keys(EVENT_FORMATS).join(", ")}`,
    );
  }
  return format;
}
