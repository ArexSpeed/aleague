import type { RiderSkills } from "@/sports/speedway/types/league";

export function getSkillAverage(skills: RiderSkills): number {
  const { strength, technique, fighting, reflex, condition } = skills;
  return (strength + technique + fighting + reflex + condition) / 5;
}
