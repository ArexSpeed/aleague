import { MATCH_FORMATS } from "@/sports/speedway/data/season";
import { getFormat, type MatchFormat, type SquadRules } from "@/sports/speedway/engine/v1";

const configOf = (competitionId: string) =>
  MATCH_FORMATS.competitions[competitionId] ?? MATCH_FORMATS.default;

/** Match format of a competition (Fixture.competitionId). A competition not in match-formats.json rides classic-15. */
export const formatOfCompetition = (competitionId: string): MatchFormat =>
  getFormat(configOf(competitionId).format);

/** Squad size and junior rule of a competition: the size comes from the format, the rule from the data. */
export const squadRulesOf = (competitionId: string): SquadRules => ({
  size: formatOfCompetition(competitionId).squadSize,
  juniors: configOf(competitionId).juniors,
});
