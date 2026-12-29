import { buildClubHistory } from "./club-history";
import { buildCompetitionsHistory } from "./competitions-history";
import { ridersWithEdits, type HistoryInput } from "./input";
import { buildLeagueHistory } from "./league-history";
import { buildRiderHistory } from "./rider-history";

/** Everything the History of one finished season needs. Pure; used by End season. */
export function buildSeasonHistory(input: HistoryInput) {
  const riders = ridersWithEdits(input.files.riders, input.seasonId, input.rows);
  const season = { ...input, files: { ...input.files, riders } };

  const league = buildLeagueHistory(season);
  const { history: competitions, warnings } = buildCompetitionsHistory(season);
  return {
    club: buildClubHistory(season.archive),
    league,
    competitions,
    riders: buildRiderHistory(season, league, competitions),
    warnings,
  };
}
