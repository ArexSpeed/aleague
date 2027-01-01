/** Rows of finished seasons that records and head-to-head are counted from. */

/** One two-sided match. The sides are club ids or nation codes. */
export type PastMatch = {
  season: string;
  competitionId: string;
  id: string;
  homeId: string;
  awayId: string;
  homeScore: number;
  awayScore: number;
};

/** One heat of clubs (or nations) of a tournament: a round group, a semi-final or a final. */
export type PastStage = {
  season: string;
  competitionId: string;
  id: string;
  rows: { teamId: string; position: number; points: number }[];
};
