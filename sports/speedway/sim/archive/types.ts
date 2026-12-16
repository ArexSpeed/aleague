import type { RiderStats, TeamStats } from "../stats";

/**
 * Archive of one finished season: what must survive the change of riders, clubs and rules in season 2.
 * Plain JSON, no functions, no Map. Built by buildSeasonArchive (build.ts), saved by scripts/build-archive.ts.
 */

export const ARCHIVE_VERSION = 1;

/** Rider as he was at the end of the season (season 2 changes age and club, so we copy it now). */
export type ArchiveRider = {
  id: string;
  name: string;
  age: number;
  nation: string | null;
  clubId: string;
  club: string;
};

/** Who a place belongs to: a club id for club competitions, a nation code for nation competitions. */
export type ArchivePlace = { place: number; teamId: string };

export type ArchiveTableRow = { pos: number; teamId: string; stats: TeamStats };

/** One two-sided pair of a bracket (cup, SuperCup, Nation Games knockout). */
export type ArchivePair = {
  id: string;
  first: string | null;
  second: string | null;
  /** Heat points over the legs, and the winner. */
  score: { first: number; second: number } | null;
  winner: string | null;
};

export type ArchiveRound = { id: string; label: string; pairs: ArchivePair[] };

export type ArchiveRiderStats = { riderId: string; teamId: string | null; stats: RiderStats };

export type CompetitionKind =
  | "league"
  | "cup"
  | "supercup"
  | "nation-table"
  | "nation-games"
  | "team-event"
  | "tournament"
  | "regio-group"
  | "individual-cycle"
  | "grand-prix";

/** One stage of a multi-team competition (a semi-final, a tournament round, a Regio group final). */
export type ArchiveStage = {
  id: string;
  label: string;
  rows: { teamId: string; position: number; points: number }[];
};

/** One line of an individual table (country cycle, Grand Prix season). */
export type ArchiveIndividualRow = {
  pos: number;
  riderId: string;
  points: number;
  wins: number;
  /** Points and place in every tournament / round, null = not ridden. */
  perRound: (number | null)[];
  places: (number | null)[];
};

export type CompetitionArchive = {
  /** Same ids as in the app: east-gold, cup-cup, nation-league ... */
  id: string;
  name: string;
  kind: CompetitionKind;
  /** rider = individual competition: `teamId` in places is then a rider id. */
  scope: "club" | "nation" | "rider";
  /** False = something is still unplayed and `places` holds only what the rules already decide. */
  complete: boolean;
  /** Places that are decided (always from 1; medals use 1-3). */
  places: ArchivePlace[];
  /** Full table where the competition has one. */
  table?: ArchiveTableRow[];
  /** Knockout bracket where the competition has one. */
  rounds?: ArchiveRound[];
  /** Results of every match of a multi-team competition (tournaments, Regio, nation Fours / Pairs). */
  stages?: ArchiveStage[];
  /** Table of an individual competition. */
  individualTable?: ArchiveIndividualRow[];
  riderStats: ArchiveRiderStats[];
};

export type ArchiveMedal = {
  competitionId: string;
  place: 1 | 2 | 3;
  teamId: string;
  /** Riders who rode at least one heat for this team in this competition. */
  riderIds: string[];
};

export type SeasonArchive = {
  v: typeof ARCHIVE_VERSION;
  seasonId: string;
  competitions: CompetitionArchive[];
  /** Ids of competitions not in this version of the archive (so nobody thinks a missing one is empty). */
  notCovered: string[];
  medals: ArchiveMedal[];
  riders: ArchiveRider[];
};
