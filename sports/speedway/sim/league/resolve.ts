import {
  CLUBS,
  LEAGUE_FINAL_FIXTURES,
  LEAGUE_FINAL_SLOTS,
  LEAGUE_SEASON,
  SEASON_FIXTURES,
} from "@/sports/speedway/data/season";

import type { StoredMatch } from "../results-store";
import { takeRanks } from "../schedule";
import { compareTable } from "../standings";
import { computeTeamStats, emptyTeamStats, isFinished } from "../stats";
import { slotId } from "./fixtures";

export type FinalStageState =
  { status: "pending"; lastRound: number; missing: number } | { status: "ready" };

export type LeagueStages = {
  /** Only leagues that have a final stage. */
  finals: Map<string, FinalStageState>;
  /** Clubs of the final-stage fixtures that are known. */
  participants: Map<string, { homeId: string; awayId: string }>;
};

/** Pure: the same results always give the same final groups. */
export function resolveLeagueStages(matches: Record<string, StoredMatch>): LeagueStages {
  const finals = new Map<string, FinalStageState>();
  const participants: LeagueStages["participants"] = new Map();

  for (const league of LEAGUE_SEASON.competitions) {
    for (const stage of league.stages) {
      if (stage.type !== "split") continue;
      const from = league.stages.find((s) => s.id === stage.from);
      if (!from || from.type !== "double-round-robin") continue;

      const played = SEASON_FIXTURES.filter(
        (f) => f.competitionId === league.id && f.stage === from.id,
      );
      const missing = played.filter((f) => {
        const match = matches[f.id];
        return !match || !isFinished(match);
      }).length;

      if (missing > 0) {
        const lastRound = Math.max(...played.map((f) => f.matchday));
        finals.set(league.id, { status: "pending", lastRound, missing });
        continue;
      }
      finals.set(league.id, { status: "ready" });

      const stats = computeTeamStats(
        matches,
        (f) => f.competitionId === league.id && f.stage === from.id,
      );
      const standings = Object.fromEntries(
        from.groups.map((group) => [
          group.id,
          CLUBS.filter(
            (c) => c.leagueId === league.id && (from.groups.length === 1 || c.group === group.id),
          )
            .map((c) => ({ teamId: c.id, ...(stats.get(c.id) ?? emptyTeamStats()) }))
            .sort((a, b) => compareTable(a, b) || a.teamId.localeCompare(b.teamId)),
        ]),
      );

      const bySlot = new Map<string, string>();
      for (const group of stage.groups) {
        takeRanks(standings, group.take).forEach((clubId, i) =>
          bySlot.set(slotId(group.id, i + 1), clubId),
        );
      }

      for (const fixture of LEAGUE_FINAL_FIXTURES) {
        if (fixture.competitionId !== league.id || fixture.stage !== stage.id) continue;
        const slots = LEAGUE_FINAL_SLOTS.get(fixture.id)!;
        const homeId = bySlot.get(slots.home);
        const awayId = bySlot.get(slots.away);
        if (homeId && awayId) participants.set(fixture.id, { homeId, awayId });
      }
    }
  }

  // A saved match keeps the clubs it was created with.
  for (const fixture of LEAGUE_FINAL_FIXTURES) {
    const match = matches[fixture.id];
    if (match?.homeId && match.awayId) {
      participants.set(fixture.id, { homeId: match.homeId, awayId: match.awayId });
    }
  }

  return { finals, participants };
}
