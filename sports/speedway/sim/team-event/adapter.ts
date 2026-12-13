import type { StoredTeamEvent } from "../../types/team-event";
import type { ChangeRiderResult } from "./lineup";
import type { eventSetupOf } from "./setup";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** What the match actions need to know about one match: a nation match and a club Regio match differ here. */
export type MatchAdapter = {
  heatsTotal: number;
  /** Input of the engine setup for the stored match. */
  setupFixture: (stored: StoredTeamEvent) => Parameters<typeof eventSetupOf>[1];
  /** A match that has not started, not saved. Throws while its teams are not known. */
  create: (attempt: number) => Promise<StoredTeamEvent>;
  /** Before Undo / Reset: refuses when a later match has started, drops a later one that is only saved. */
  guard: () => Promise<ActionResult | null>;
  changeRider: (
    stored: StoredTeamEvent,
    team: number,
    slot: number,
    riderId: string,
  ) => ChangeRiderResult;
};
