"use client";

import { resetMatchAction, simulateMatchAction } from "@/sports/speedway/sim/actions";
import { matchCapabilities, SIM_UNAVAILABLE_HINT } from "@/sports/speedway/sim/match-capabilities";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import { isDraftDirty, useLineupStore } from "@/sports/speedway/stores/match-lineup";
import type { Match } from "@/sports/speedway/types/match";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";
import { parseHistoryMatchId } from "@/sports/speedway/sim/history-match-id";

/** Test tools under the match hero: play the rest of the match, or throw it away. */
export function MatchSimBar({ match }: { match: Match }) {
  const started = match.heats.some((heat) => heat.homePoints !== null);
  const dirty = useLineupStore((s) => isDraftDirty(s, match.id, match.squads));
  const { simulate } = matchCapabilities(match.id);

if (!isSimEnabled() || parseHistoryMatchId(match.id)) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-line pt-3">
      <span className="text-[10px] font-black tracking-wider text-fg-faint uppercase">Test tools</span>
      {match.status !== "finished" ? (
        <SimButton
          tone="primary"
          action={simulateMatchAction.bind(null, match.id)}
          disabled={dirty || !simulate}
          title={!simulate ? SIM_UNAVAILABLE_HINT : dirty ? "Save or reset your lineup first" : undefined}
        >
          Simulate match
        </SimButton>
      ) : null}
      {started ? (
        <SimButton
          tone="danger"
          action={resetMatchAction.bind(null, match.id)}
          disabled={!simulate}
          title={!simulate ? SIM_UNAVAILABLE_HINT : undefined}
        >
          Reset match
        </SimButton>
      ) : null}
    </div>
  );
}