import type { TeamEventDefinition, TeamEventFixture, TeamEventSlot } from "../../types/team-event";

/**
 * One match per stage of every competition. Seeded stages already know their nations, later stages
 * keep the places they wait for.
 */
export function generateTeamEventFixtures(
  definitions: readonly TeamEventDefinition[],
): TeamEventFixture[] {
  return definitions.flatMap((def) =>
    def.stages.map((stage): TeamEventFixture => {
      const slots: TeamEventSlot[] =
        "seeds" in stage
          ? stage.seeds.map((seed) => ({ nation: def.seedOrder[seed - 1]! }))
          : stage.qualifiers.map((qualifier) => ({ ...qualifier }));

      return {
        id: `${def.id}-${stage.id}`,
        competitionId: def.id,
        stage: stage.id,
        label: stage.label,
        matchFormat: def.matchFormat,
        juniors: def.juniors,
        host: def.host,
        slots,
      };
    }),
  );
}
