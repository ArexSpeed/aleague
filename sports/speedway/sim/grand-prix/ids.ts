import type { GrandPrixDefinition } from "@/sports/speedway/types/grand-prix";
import type { IndividualDivision } from "@/sports/speedway/types/individual";

export type GrandPrixFixture = {
  id: string;
  competitionId: "grand-prix";
  stage: "gpe" | "gp";
  division: IndividualDivision;
  round?: number;
  week: number;
};

export const grandPrixFixtureId = (
  stage: "gpe" | "gp",
  division: IndividualDivision,
  round?: number,
) => (stage === "gpe" ? `grand-prix-gpe-${division}` : `grand-prix-gp-${division}-r${round}`);

export function generateGrandPrixFixtures(def: GrandPrixDefinition): GrandPrixFixture[] {
  const fixtures: GrandPrixFixture[] = [];
  for (const division of def.divisions) {
    fixtures.push({
      id: grandPrixFixtureId("gpe", division),
      competitionId: "grand-prix",
      stage: "gpe",
      division,
      week: 0,
    });
    for (let round = 1; round <= def.rounds; round++) {
      fixtures.push({
        id: grandPrixFixtureId("gp", division, round),
        competitionId: "grand-prix",
        stage: "gp",
        division,
        round,
        week: 0,
      });
    }
  }
  return fixtures;
}
