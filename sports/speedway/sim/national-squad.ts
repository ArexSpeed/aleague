import { RIDERS } from "@/sports/speedway/data/season";
import { overall } from "@/sports/speedway/engine/v1";
import { JUNIOR_MAX_AGE } from "@/sports/speedway/engine/v1/squad";
import type { SquadKind } from "@/sports/speedway/types/national-squad";

/**
 * Pure rules of a national squad: who can join it, whether a pick is valid, and the automatic pick.
 * No I/O here: saving lives in national-squad-store.ts. scripts/check-national-squad.ts tests this file.
 */

export const NATIONAL_SQUAD_SIZE = 10;

export type { SquadKind };

export type SquadValidation = { ok: true } | { ok: false; error: string };

type SquadRider = (typeof RIDERS)[number];

const JUNIOR_TAGS = new Set(["nation-junior", "nation-junior-fours", "nation-junior-pairs"]);

/** The junior competitions play with the junior squad, every other nation competition with the open one. */
export const squadKindOf = (competitionId: string): SquadKind =>
  JUNIOR_TAGS.has(competitionId) ? "junior" : "open";

/** Strongest first by the engine's overall rating; a tie goes to the lower id (same rule as pickSquad). */
const byOverall = (a: SquadRider, b: SquadRider) =>
  overall(b) - overall(a) || a.id.localeCompare(b.id);

const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));

/** Riders who can be picked for the squad of a nation, strongest first. Junior: age <= JUNIOR_MAX_AGE. */
export function eligibleRiders(nationCode: string, kind: SquadKind): SquadRider[] {
  return RIDERS.filter(
    (rider) => rider.nation === nationCode && (kind === "open" || rider.age <= JUNIOR_MAX_AGE),
  ).sort(byOverall);
}

/** Checks a pick of rider ids. The first failing rule wins; the messages are shown to the user. */
export function validateNationalSquad(
  nationCode: string,
  kind: SquadKind,
  riderIds: readonly string[],
): SquadValidation {
  if (riderIds.length !== NATIONAL_SQUAD_SIZE) {
    return { ok: false, error: `A squad needs exactly ${NATIONAL_SQUAD_SIZE} riders` };
  }
  if (new Set(riderIds).size !== riderIds.length) {
    return { ok: false, error: "A rider can be in the squad only once" };
  }
  for (const id of riderIds) {
    const rider = RIDER_BY_ID.get(id);
    if (!rider || rider.nation !== nationCode) {
      return { ok: false, error: "Rider is not from this nation" };
    }
    if (kind === "junior" && rider.age > JUNIOR_MAX_AGE) {
      return {
        ok: false,
        error: `Only juniors (${JUNIOR_MAX_AGE} or younger) can join the junior squad`,
      };
    }
  }
  return { ok: true };
}

/** The 10 best eligible riders by overall rating, strongest first. Deterministic. */
export function autoPickSquad(nationCode: string, kind: SquadKind): string[] {
  return eligibleRiders(nationCode, kind)
    .slice(0, NATIONAL_SQUAD_SIZE)
    .map((rider) => rider.id);
}

/** TODO: the current season from the config. For now squads belong to season 1, like data/season-1/. */
export const SQUAD_SEASON_ID = "season-1";

/**
 * Id of a squad record in the results table. The "squad-" prefix must match SQUAD_PREFIX in
 * results-store.ts, which keeps these rows out of the match results.
 */
export const squadRecordId = (seasonId: string, nationCode: string, kind: SquadKind) =>
  `squad-${seasonId}-${nationCode}-${kind}`;

export type ResolvedSquad = {
  riderIds: string[];
  /** True when nobody saved a squad (or the saved one is no longer valid) and the automatic pick is used. */
  auto: boolean;
};

/** The saved squad when it is there and still valid, otherwise the automatic pick. */
export function resolveSquad(
  saved: readonly string[] | null,
  nationCode: string,
  kind: SquadKind,
): ResolvedSquad {
  if (saved && validateNationalSquad(nationCode, kind, saved).ok) {
    return { riderIds: [...saved], auto: false };
  }
  return { riderIds: autoPickSquad(nationCode, kind), auto: true };
}
