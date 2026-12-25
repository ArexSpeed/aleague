import { HISTORY_SEASON_IDS } from "@/sports/speedway/data/history/seasons";
import { SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import { seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { getLeagueTeam } from "./league";
import { getLeagueHistory } from "./league-history";

export type TeamStanding = {
  /** "West Gold" */
  league: string;
  /** Place in that league; null before the first match. */
  place: number | null;
};

const LEAGUE_NAMES: Record<string, string> = {
  "east-gold": "East Gold",
  "west-gold": "West Gold",
  "east-silver": "East Silver",
  "west-silver": "West Silver",
};

/**
 * League and place of a club in a season: the current table, or the final table of a finished
 * season. Null for anything that is not a club (nation, free agents).
 */
export async function getTeamStanding(
  season: SeasonId,
  teamId: string,
): Promise<TeamStanding | null> {
  // The league of a club can differ between seasons (promotion, relegation).
  const club = SEASON_FILES[season].clubs.find((item) => item.id === teamId);
  if (!club) return null;
  const league = LEAGUE_NAMES[club.leagueId] ?? club.leagueId;

  const finished = HISTORY_SEASON_IDS.find((id) => seasonIdOf(id) === season);
  if (finished) {
    const rows = getLeagueHistory(finished, club.leagueId).tables.flatMap((table) => table.teams);
    return { league, place: rows.find((team) => team.id === teamId)?.pos ?? null };
  }

  const team = await getLeagueTeam(teamId);
  return { league, place: team && team.games > 0 ? team.pos : null };
}
