import type { RegioDefinition, RegioFixture, RegioGroup } from "../../types/regio";

export const REGIO_COMPETITION_ID = "tournaments-regio";

/** tournaments-regio-<group>-r<round>, the final: tournaments-regio-<group>-final. */
export const regioFixtureId = (group: number, round: string) =>
  `${REGIO_COMPETITION_ID}-${group}-${round}`;

export type ParsedRegioFixtureId = { group: number; round: string };

export function parseRegioFixtureId(id: string): ParsedRegioFixtureId | null {
  const match = /^tournaments-regio-(\d+)-(r\d+|final)$/.exec(id);
  return match ? { group: Number(match[1]), round: match[2]! } : null;
}

/**
 * Every four-team match of the tournament: per group the rounds from the schedule and the final.
 * 8 groups x (6 rounds + final) = 56. The final has no clubs until the group table decides.
 */
export function generateRegioFixtures(
  def: RegioDefinition,
  groups: readonly RegioGroup[],
): RegioFixture[] {
  const fixtures: RegioFixture[] = [];

  for (const group of groups) {
    for (const round of def.rounds) {
      const clubOf = (number: number) => group.clubIds[number - 1] ?? null;
      fixtures.push({
        id: regioFixtureId(group.number, round.id),
        competition: REGIO_COMPETITION_ID,
        group: group.number,
        round: round.id,
        participants: [
          clubOf(round.host),
          clubOf(round.guests[0]),
          clubOf(round.guests[1]),
          clubOf(round.guests[2]),
        ],
      });
    }
    fixtures.push({
      id: regioFixtureId(group.number, def.final.id),
      competition: REGIO_COMPETITION_ID,
      group: group.number,
      round: def.final.id,
      participants: [null, null, null, null],
    });
  }

  return fixtures;
}
