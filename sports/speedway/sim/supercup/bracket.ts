import { matchScore } from "@/sports/speedway/engine/v1";
import type { SuperCupDefinition } from "@/sports/speedway/types/supercup";

import { resolvePair, type PairResult } from "../cup/resolve";
import type { StoredMatch } from "../results-store";
import { isFinished } from "../stats";
import { superCupFixtureId, superCupPairsIn } from "./fixtures";

/**
 * Knockout bracket seeded by the club ranking (1 v 16, 8 v 9, ...). The better seed hosts (with two
 * legs: hosts the return match) and goes on after a tie. TODO: run-off heat. Pure.
 */

export type SuperCupPair = {
  number: number;
  /** Hosts leg 1. Both null while the pair is not known. */
  first: string | null;
  second: string | null;
  fixtureIds: string[];
  result: PairResult | null;
};

export type SuperCupBracket = {
  rounds: { id: string; label: string; pairs: SuperCupPair[] }[];
  /** Clubs of every match whose pair is known. */
  participants: Map<string, { homeId: string; awayId: string }>;
};

/** Seed numbers in bracket order: neighbours meet in round 1, winners of neighbouring pairs later. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, sum - seed]);
  }
  return order;
}

export function resolveSuperCupBracket(input: {
  definition: SuperCupDefinition;
  /** Clubs of the field, null while it is not complete. */
  field: readonly string[] | null;
  /** All clubs, best first. */
  ranking: readonly string[];
  matches: Record<string, StoredMatch>;
}): SuperCupBracket {
  const { definition, field, ranking, matches } = input;
  const position = new Map(ranking.map((id, i) => [id, i]));
  const seedRank = (clubId: string) => position.get(clubId) ?? Number.MAX_SAFE_INTEGER;
  const byRank = (a: string, b: string) => seedRank(a) - seedRank(b) || a.localeCompare(b);

  const seeded = field ? [...field].sort(byRank) : null;
  let entrants: (string | null)[] = seedOrder(definition.size).map(
    (seed) => seeded?.[seed - 1] ?? null,
  );

  const participants: SuperCupBracket["participants"] = new Map();
  const rounds = definition.rounds.map((round, roundIndex) => {
    const winners: (string | null)[] = [];
    const pairs = Array.from({ length: superCupPairsIn(definition, roundIndex) }, (_, i) => {
      const number = i + 1;
      const fixtureIds = Array.from({ length: definition.legs }, (_, leg) =>
        superCupFixtureId(round.id, number, leg + 1),
      );

      let first: string | null = null;
      let second: string | null = null;
      // A started pair keeps the clubs it was started with.
      const started = matches[fixtureIds[0]!];
      if (started?.homeId && started.awayId) {
        [first, second] = [started.homeId, started.awayId];
      } else {
        const [a, b] = [entrants[2 * i], entrants[2 * i + 1]];
        if (a && b) {
          const [better, worse] = [a, b].sort(byRank) as [string, string];
          [first, second] = definition.legs === 1 ? [better, worse] : [worse, better];
        }
      }

      let result: PairResult | null = null;
      if (first && second) {
        fixtureIds.forEach((id, leg) => {
          participants.set(
            id,
            leg % 2 === 0 ? { homeId: first, awayId: second } : { homeId: second, awayId: first },
          );
        });
        const scores = fixtureIds.map((id) => {
          const match = matches[id];
          return match && isFinished(match) ? matchScore(match.heats) : null;
        });
        result = resolvePair(first, second, scores, seedRank);
      }
      winners.push(result?.winner ?? null);
      return { number, first, second, fixtureIds, result };
    });
    entrants = winners;
    return { id: round.id, label: round.label, pairs };
  });

  return { rounds, participants };
}
