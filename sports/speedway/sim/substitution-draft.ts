import { validateSubstitution } from "@/sports/speedway/engine/v1";
import type { LineupDraft } from "./lineup-draft";
import { formatOfCompetition } from "./match-format";
import { FIXTURE_BY_ID, RIDER_BY_ID, setupOf, toEngineRider } from "./match-setup";
import type { StoredMatch } from "./results-store";

/**
 * Puts the substitutions of a draft into the match, one by one, checking each by the rules of the match's format
 * (engine/v1/substitutions.ts). Throws the English message of the first broken rule.
 * The draft is sent with every Start, so for a format with rules the heats already ridden are skipped.
 * A format without rules (`substitutions: null`) saves everything as it comes.
 */
export function applySubstitutions(match: StoredMatch, draft: LineupDraft["substitutions"]): void {
  const competitionId = FIXTURE_BY_ID.get(match.fixtureId)?.competitionId ?? "";
  const format = formatOfCompetition(competitionId);
  match.substitutions ??= {};

  for (const [heat, byGate] of Object.entries(draft ?? {})) {
    const heatNumber = Number(heat);
    if (format.substitutions && heatNumber <= match.heats.length) continue;

    for (const [gate, sub] of Object.entries(byGate)) {
      const gateNumber = Number(gate);
      const rider = RIDER_BY_ID.get(sub.riderId);
      if (!rider) throw new Error("Unknown rider");
      const check = validateSubstitution(
        format,
        setupOf(match),
        match.heats,
        heatNumber,
        gateNumber,
        {
          rider: toEngineRider(rider),
          kind: sub.kind,
        },
      );
      if (!check.ok) throw new Error(check.error);
      match.substitutions[heatNumber] ??= {};
      match.substitutions[heatNumber][gateNumber] = { riderId: sub.riderId, kind: sub.kind };
    }
  }
}
