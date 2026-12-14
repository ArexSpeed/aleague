import type { Fixture } from "@/sports/speedway/data/schema";
import type { SuperCupDefinition } from "@/sports/speedway/types/supercup";

/** Ids and fixtures of the SuperCup matches: cup-supercup-<round>-<pair>-<leg>. No data imports. */

export const superCupFixtureId = (round: string, pair: number, leg: number) =>
  `cup-supercup-${round}-${pair}-${leg}`;

export type SuperCupFixture = Fixture & { pair: number; leg: number };

export const superCupPairsIn = (def: SuperCupDefinition, roundIndex: number) =>
  def.size / 2 ** (roundIndex + 1);

/** Every match of the bracket, without clubs: they come from the field and the results. */
export function generateSuperCupFixtures(def: SuperCupDefinition): SuperCupFixture[] {
  return def.rounds.flatMap((round, roundIndex) =>
    Array.from({ length: superCupPairsIn(def, roundIndex) }, (_, i) => i + 1).flatMap((pair) =>
      Array.from({ length: def.legs }, (_, i) => ({
        id: superCupFixtureId(round.id, pair, i + 1),
        competitionId: def.id,
        stage: round.id,
        group: "bracket",
        matchday: roundIndex + 1,
        // No calendar yet (separate task), 0 = not scheduled.
        week: 0,
        homeId: "",
        awayId: "",
        pair,
        leg: i + 1,
      })),
    ),
  );
}

const SUPERCUP_ID = /^cup-supercup-(r(\d+))-(\d+)-(\d+)$/;

export function parseSuperCupFixtureId(id: string) {
  const match = SUPERCUP_ID.exec(id);
  if (!match) return null;
  return {
    round: match[1]!,
    roundNumber: Number(match[2]),
    pair: Number(match[3]),
    leg: Number(match[4]),
  };
}
