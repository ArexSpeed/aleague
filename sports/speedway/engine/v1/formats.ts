import type { GateDef, HeatDef, MatchFormat } from "./format";

/**
 * The standard league programme. Numbers are slots inside the squad of 8:
 * the table's home 9-16 is slot 1-8, away 1-8 is slot 1-8. Slots 6-8 are the juniors.
 * [home pair, away pair] per heat. Heats 14 and 15 are nominated, see CLASSIC_15.nominated.
 */
export const HEAT_PROGRAM: [[number, number], [number, number]][] = [
  [
    [1, 2],
    [1, 2],
  ],
  [
    [6, 7],
    [6, 7],
  ],
  [
    [3, 4],
    [3, 4],
  ],
  [
    [5, 7],
    [5, 7],
  ],
  [
    [3, 4],
    [1, 2],
  ],
  [
    [5, 6],
    [3, 4],
  ],
  [
    [1, 2],
    [5, 6],
  ],
  [
    [5, 7],
    [1, 2],
  ],
  [
    [1, 2],
    [3, 4],
  ],
  [
    [3, 4],
    [5, 7],
  ],
  [
    [1, 5],
    [2, 4],
  ],
  [
    [3, 6],
    [1, 6],
  ],
  [
    [2, 4],
    [3, 5],
  ],
];

const home = (slot: number): GateDef => ({ side: "home", slot });
const away = (slot: number): GateDef => ({ side: "away", slot });

/** Club league: gates 1-2 = home, 3-4 = away. */
const classicHeat = ([h1, h2]: [number, number], [a1, a2]: [number, number]): HeatDef => [
  home(h1),
  home(h2),
  away(a1),
  away(a2),
];

const NOMINATED_GATES: HeatDef = [
  { side: "home", nominated: 0 },
  { side: "home", nominated: 1 },
  { side: "away", nominated: 0 },
  { side: "away", nominated: 1 },
];

/**
 * The club league and the cup. Heat 14 = the two best (overall) of the riders ranked 3rd-5th in the team's
 * match classification, heat 15 = the riders ranked 1st-2nd. Both rankings count heats 1-13 (heat 15 does
 * not see heat 14), as before the format became data.
 */
export const CLASSIC_15: MatchFormat = {
  id: "classic-15",
  squadSize: 8,
  heats: [...HEAT_PROGRAM.map(([h, a]) => classicHeat(h, a)), NOMINATED_GATES, NOMINATED_GATES],
  nominated: {
    rule: "league-overall",
    heats: {
      14: { rankAfter: 13, ranks: [3, 5], pick: "best-overall" },
      15: { rankAfter: 13, ranks: [1, 2], pick: "all" },
    },
  },
  /** Slots 1-8: away 1-8, home 9-16. */
  shirtNumber: (side, slot) => (side === "home" ? 9 : 1) + slot - 1,
  substitutions: {
    reserveSlot: 8,
    reserveMaxHeats: 5,
    juniorSlots: [6, 7, 8], // CLASSIC_15
    tactical: { trailingBy: 6, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    tacticalPointsMultiplier: 1,
  },
  normalSubstituteSlots: [6, 7, 8],
  tacticalSlots: [1, 2, 3, 4, 5, 6, 7, 8],
};

/**
 * docs/match-format/nation-league.md. Tracks A-D = gates 1-4. Shirt 1-7 = home slot n, 9-15 = away slot n - 8
 * (8 and 15+1 are unused). Heats 1-12 are fixed, heats 13-15 are nominated from the ranking after heat 12.
 */
const NATION_LEAGUE_TABLE: [number, number, number, number][] = [
  [9, 1, 10, 2],
  [11, 3, 12, 4],
  [5, 13, 6, 14],
  [3, 9, 4, 10],
  [12, 5, 11, 6],
  [13, 2, 14, 1],
  [10, 6, 9, 5],
  [1, 11, 2, 12],
  [14, 4, 13, 3],
  [2, 12, 5, 9],
  [6, 14, 3, 11],
  [4, 10, 1, 13],
];

const fromShirt = (shirt: number): GateDef =>
  shirt >= 9 ? { side: "home", slot: shirt - 8 } : { side: "away", slot: shirt };

const nationHeat = ([a, b, c, d]: [number, number, number, number]): HeatDef => [
  fromShirt(a),
  fromShirt(b),
  fromShirt(c),
  fromShirt(d),
];

/** Higher ranked of the pair on the inner track (A home, B away), lower ranked on the outer one (C home, D away). */
const NATION_NOMINATED_GATES: HeatDef = [
  { side: "home", nominated: 0 },
  { side: "away", nominated: 0 },
  { side: "home", nominated: 1 },
  { side: "away", nominated: 1 },
];

/** Nation League and Nation Junior. */
export const NATION_LEAGUE: MatchFormat = {
  id: "nation-league",
  squadSize: 7,
  heats: [
    ...NATION_LEAGUE_TABLE.map(nationHeat),
    NATION_NOMINATED_GATES,
    NATION_NOMINATED_GATES,
    NATION_NOMINATED_GATES,
  ],
  nominated: {
    rule: "nation-ranking",
    heats: {
      13: { rankAfter: 12, ranks: [5, 6], pick: "all" },
      14: { rankAfter: 12, ranks: [3, 4], pick: "all" },
      15: { rankAfter: 12, ranks: [1, 2], pick: "all" },
    },
  },
  /** Slots 1-7: away 1-7, home 9-15. */
  shirtNumber: (side, slot) => (side === "home" ? 8 : 0) + slot,
  substitutions: {
    reserveSlot: 7,
    reserveMaxHeats: 5,
    juniorSlots: [], // NATION_LEAGUE
    tactical: { trailingBy: 6, oncePerRider: true },
    maxHeatsPerRider: 5,
    maxHeatsPerRiderWithTactical: 6,
    // TODO: confirm (docs/match-format/nation-league.md: 1 = no doubling)
    tacticalPointsMultiplier: 1,
  },
  normalSubstituteSlots: [7],
  tacticalSlots: [1, 2, 3, 4, 5, 6],
};

export const DEFAULT_FORMAT_ID = CLASSIC_15.id;

export const FORMATS: Record<string, MatchFormat> = {
  [CLASSIC_15.id]: CLASSIC_15,
  [NATION_LEAGUE.id]: NATION_LEAGUE,
};

export function getFormat(id: string): MatchFormat {
  const format = FORMATS[id];
  if (!format)
    throw new Error(
      `Unknown match format "${id}". Known formats: ${Object.keys(FORMATS).join(", ")}`,
    );
  return format;
}
