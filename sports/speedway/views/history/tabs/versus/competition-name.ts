import { RIDER_COMPETITIONS } from "@/sports/speedway/types/rider-profile";

/** "cup-cup" -> "Cup", "tournaments-regio-g3" -> "Regio group 3". */
export function competitionName(id: string): string {
  const regio = /^tournaments-regio-g(\d+)$/.exec(id);
  if (regio) return `Regio group ${regio[1]}`;
  const short = id.replace(/^cup-(cup|supercup)$/, "$1");
  return RIDER_COMPETITIONS.find((item) => item.id === short)?.label ?? id;
}
