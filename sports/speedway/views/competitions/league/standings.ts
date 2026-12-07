import type { LeagueTeam } from "@/sports/speedway/types/league";
import type { Venue } from "@/sports/speedway/views/competitions/league/search-params";
import { podiumBadgeClass } from "@/components/table/row-lead";

/** Numbers shown in one table row for the selected venue filter (All / Home / Away). */
export function getRowStats(team: LeagueTeam, venue: Venue) {
  const v = venue === "home" ? team.home : venue === "away" ? team.away : null;
  const games = v ? v.games : team.games;
  return {
    rounds: games,
    won: v ? v.won : team.won,
    draw: v ? v.draw : team.draw,
    lose: v ? v.lose : team.lose,
    bonus: team.bonus,
    matches: games,
    points: v ? v.pts : team.points,
  };
}

/**
 * Position badge: medals for 1-3, red for relegation, a ring for promotion.
 * Without a `zone` (nations) the last place is the relegation one.
 */
export function positionBadgeClass(pos: number, totalTeams: number, zone?: LeagueTeam["zone"]): string {
  const relegated = zone ? zone === "relegation" : pos > 3 && pos === totalTeams;
  const base = relegated ? "bg-rank-relegation text-rank-on-dark font-black" : podiumBadgeClass(pos);
  return zone === "promotion" ? `${base} ring-2 ring-win` : base;
}
