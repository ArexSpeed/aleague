import { cache } from "react";

import { SUPERCUP_DEFINITION } from "@/sports/speedway/data/season";

import type { ResolvedFixture } from "../cup/resolve-fixture";
import { heatsPlayed, type MatchSummary } from "../match-summary";
import { readSummariesByPrefix } from "../results-store";
import { isFinished } from "../stats";
import { resolveSuperCupBracket, type SuperCupBracket } from "./bracket";
import { resolveSuperCupField, type SuperCupField } from "./field";
import { parseSuperCupFixtureId, superCupFixtureId } from "./fixtures";
import { loadQualificationInputs } from "./inputs";

const PREFIXES = ["east-gold-", "west-gold-", "east-silver-", "west-silver-", "cup-supercup-"];

export type SuperCupRuntime = {
  field: SuperCupField;
  bracket: SuperCupBracket;
  matches: Record<string, MatchSummary>;
};

/** The whole SuperCup from the stored results. Cached per request. */
export const getSuperCupRuntime = cache(async (): Promise<SuperCupRuntime> => {
  const matches = await readSummariesByPrefix(PREFIXES);
  const inputs = await loadQualificationInputs(matches);
  const field = resolveSuperCupField(SUPERCUP_DEFINITION, inputs);
  const bracket = resolveSuperCupBracket({
    definition: SUPERCUP_DEFINITION,
    field: field.complete ? field.places.map((place) => place.clubId!) : null,
    ranking: inputs.ranking ?? [],
    matches,
  });
  return { field, bracket, matches };
});

export async function resolveSuperCupFixture(fixtureId: string): Promise<ResolvedFixture> {
  const id = parseSuperCupFixtureId(fixtureId)!;
  const { bracket, matches } = await getSuperCupRuntime();
  const clubs = bracket.participants.get(fixtureId);
  if (!clubs) return { ok: false, error: "This pair is not known yet" };

  if (!matches[fixtureId] && id.leg > 1) {
    const previous = matches[superCupFixtureId(id.round, id.pair, id.leg - 1)];
    if (!previous || !isFinished(previous)) {
      return { ok: false, error: `Play leg ${id.leg - 1} of this pair first` };
    }
  }
  return { ok: true, ...clubs };
}

/** A result cannot be taken back once a later round or the next leg has started. */
export async function canRewindSuperCup(
  fixtureId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = parseSuperCupFixtureId(fixtureId)!;
  const saved = await readSummariesByPrefix(["cup-supercup-"]);
  const blocking = Object.keys(saved).find((otherId) => {
    const other = parseSuperCupFixtureId(otherId);
    if (!other || heatsPlayed(saved[otherId]!) === 0) return false;
    return (
      other.roundNumber > id.roundNumber ||
      (other.roundNumber === id.roundNumber && other.pair === id.pair && other.leg > id.leg)
    );
  });
  return blocking
    ? { ok: false, error: `Cannot take this back: ${blocking} has already started` }
    : { ok: true };
}
