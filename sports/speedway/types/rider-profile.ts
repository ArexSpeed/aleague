/** Data of the rider panel (Teams > Riders). Plain JSON: the finished seasons are stored in this shape. */

/** Competitions a rider can have numbers in, in the order the panel shows them. */
export const RIDER_COMPETITIONS = [
  { id: "east-gold", label: "East Gold", badge: "EG" },
  { id: "west-gold", label: "West Gold", badge: "WG" },
  { id: "east-silver", label: "East Silver", badge: "ES" },
  { id: "west-silver", label: "West Silver", badge: "WS" },
  { id: "cup", label: "Cup", badge: "CUP" },
  { id: "supercup", label: "SuperCup", badge: "SC" },
  { id: "tournaments-pairs", label: "Pairs", badge: "PAR" },
  { id: "tournaments-fours", label: "Fours", badge: "4S" },
  { id: "tournaments-regio", label: "Regio", badge: "REG" },
  { id: "country-open", label: "National Championship", badge: "NC" },
  { id: "country-junior", label: "National Championship Junior", badge: "NCJ" },
  { id: "gp-open", label: "Grand Prix", badge: "GP" },
  { id: "gp-junior", label: "Grand Prix Junior", badge: "GPJ" },
  { id: "nation-league", label: "Nation League", badge: "NL" },
  { id: "nation-junior", label: "Nation Junior", badge: "NJ" },
  { id: "nation-games", label: "Nation Games", badge: "NG" },
  { id: "nation-fours", label: "Nation 4Teams", badge: "N4" },
  { id: "nation-junior-fours", label: "Nation 4Teams Junior", badge: "N4J" },
  { id: "nation-pairs", label: "Nation Pairs", badge: "NP" },
  { id: "nation-junior-pairs", label: "Nation Pairs Junior", badge: "NPJ" },
] as const;

export type RiderCompetitionId = (typeof RIDER_COMPETITIONS)[number]["id"];

/** Numbers from the heats of one competition with teams. */
export type RiderTeamLine = {
  kind: "team";
  competition: RiderCompetitionId;
  matches: number;
  heats: number;
  points: number;
  bonus: number;
  avgMatch: number;
  avgHeat: number;
  /** How many times the rider finished 1st, 2nd, 3rd and 4th. */
  places: [number, number, number, number];
};

/** Place in the classification of an individual competition. */
export type RiderIndividualLine = {
  kind: "individual";
  competition: RiderCompetitionId;
  place: number;
  points: number;
  /** Tournaments / GP rounds won. */
  wins: number;
  podiums: number;
  /** Tournaments / GP rounds with points. */
  tournaments: number;
  /** True = the whole cycle is ridden, the place is final. */
  complete: boolean;
};

export type RiderStatLine = RiderTeamLine | RiderIndividualLine;

/** Sides of a two-team match: club ids or nation codes, and the score. */
export type RiderMatchRef = [home: string, away: string, homeScore: number, awayScore: number];

/** One two-team match of a rider: fixture id, side (0 = home), heats, points, bonus. */
export type RiderGame = [
  fixtureId: string,
  side: 0 | 1,
  heats: number,
  points: number,
  bonus: number,
];

export type RiderNumbers = {
  stats: RiderStatLine[];
  games: RiderGame[];
};

export type RiderMedal = { competitionId: string; place: 1 | 2 | 3 };

/** One finished season of every rider (data/history/season-N-riders.json). */
export type RiderSeasonFile = {
  seasonId: string;
  matches: Record<string, RiderMatchRef>;
  riders: Record<string, RiderNumbers & { medals: RiderMedal[] }>;
};
