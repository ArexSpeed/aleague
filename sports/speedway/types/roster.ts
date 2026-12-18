import type { RiderSkills, RiderTelemetry } from "./league";

/** Id of the "team" that lists riders without a club. */
export const FREE_AGENTS_ID = "free-agents";

export type RosterTeamKind = "free-agents" | "club" | "nation";

/** One entry of the team selector on Teams > Riders. */
export type RosterTeamOption = {
  id: string;
  label: string;
  kind: RosterTeamKind;
};

/** A row of Teams > Riders: identity, age, the five skills and the club badge shown next to the name. */
export type RosterRider = {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  skills: RiderSkills;
  /** Nation code ("ARK"). */
  nation: string;
  /** Club id, "" = free agent. */
  clubId: string;
  teamColor: string;
  teamIcon: string;
};

export type Roster = {
  /** The team that was really shown (an unknown id falls back to the first club). */
  teamId: string;
  riders: RosterRider[];
};

/** A roster row with the league statistics of the season (Teams > Riders > Stats). */
export type RosterRiderWithStats = RosterRider &
  RiderTelemetry & { home: RiderTelemetry; away: RiderTelemetry };
