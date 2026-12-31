import type { RosterRider, RosterRiderWithStats } from "@/sports/speedway/types/roster";
import { getSkillAverage } from "@/sports/speedway/views/competitions/shared/stats/riders-columns";

/** Order of the Riders list. The aside shows the first rider of it when none is selected. */
export const sortBySkills = <T extends RosterRider>(riders: readonly T[]): T[] =>
  [...riders].sort(
    (a, b) =>
      getSkillAverage(b.skills) - getSkillAverage(a.skills) || a.lastName.localeCompare(b.lastName),
  );

export const sortByAverage = <T extends RosterRiderWithStats>(riders: readonly T[]): T[] =>
  [...riders].sort(
    (a, b) => b.avgHeat - a.avgHeat || b.points - a.points || a.lastName.localeCompare(b.lastName),
  );
