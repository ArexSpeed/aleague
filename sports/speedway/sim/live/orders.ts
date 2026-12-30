import type { Side } from "@/sports/speedway/types/match";
import type { MatchOrder } from "@/sports/speedway/types/schedule";
import { validateSquad } from "../lineup-draft";
import { squadRulesOf } from "../match-format";
import { clubsOfMatch, FIXTURE_BY_ID, participantRiders } from "../match-setup";
import type { StoredMatch } from "../results-store";
import { applySubstitutions } from "../substitution-draft";

/** The owner's orders put into a match. Used by the cron before a heat and by the match page. */

const reason = (error: unknown) => (error instanceof Error ? error.message : "Invalid order");

/** Throws when the squad of the side would break a rule. */
function applySquad(match: StoredMatch, side: Side, orders: MatchOrder[]) {
  const competitionId = FIXTURE_BY_ID.get(match.fixtureId)?.competitionId ?? "";
  const pool = participantRiders(competitionId, clubsOfMatch(match)[`${side}Id`]);
  const riders = new Map(pool.map((r) => [r.id, { age: r.age }]));
  const squad = [...match.squads[side]];
  for (const order of orders) {
    if (order.position > squad.length) throw new Error(`Invalid squad slot ${order.position}`);
    if (!riders.has(order.riderId)) throw new Error("Rider is not in this club");
    squad[order.position - 1] = order.riderId;
  }
  const check = validateSquad(squad, riders, squadRulesOf(competitionId).juniors);
  if (!check.ok) throw new Error(check.reason);
  match.squads[side] = squad;
}

/**
 * Applies the pending orders that concern the next heat (`all` = every heat, for display).
 * Mutates the match and returns what happened to each order it looked at.
 */
export function applyOrders(match: StoredMatch, orders: MatchOrder[], all = false): MatchOrder[] {
  const next = match.heats.length + 1;
  const pending = orders.filter((o) => o.status === "pending");
  const result: MatchOrder[] = [];
  const set = (o: MatchOrder, error: string | null) =>
    result.push({ ...o, status: error ? "rejected" : "applied", reason: error });

  for (const side of ["home", "away"] as const) {
    const squad = pending.filter((o) => o.type === "squad" && o.side === side);
    if (!squad.length) continue;
    let error: string | null = null;
    try {
      if (match.heats.length > 0) throw new Error("The match has already started");
      applySquad(match, side, squad);
    } catch (e) {
      error = reason(e);
    }
    squad.forEach((o) => set(o, error));
  }

  for (const order of pending.filter((o) => o.type === "substitution")) {
    if (order.heat < next) {
      set(order, "Heat already ridden");
      continue;
    }
    if (order.heat > next && !all) continue;
    try {
      applySubstitutions(match, {
        [order.heat]: {
          [order.position]: { riderId: order.riderId, kind: order.subKind ?? "normal" },
        },
      });
      set(order, null);
    } catch (e) {
      set(order, reason(e));
    }
  }
  return result;
}
