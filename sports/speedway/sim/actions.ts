"use server";

import { revalidatePath } from "next/cache";

import {
  SEASON_FIXTURES,
  LEAGUE_FINAL_FIXTURES,
  NATION_GAMES_FIXTURES,
  SUPERCUP_FIXTURES,
  CUP_FIXTURES,
} from "@/sports/speedway/data/season";
import { MATCH_HEATS, setNextHeat } from "@/sports/speedway/engine/v1";
import { resolveLeagueIds } from "@/sports/speedway/api/league";
import type { Side } from "@/sports/speedway/types/match";
import type { LineupDraft } from "./lineup-draft";
import {
  clubsOfMatch,
  FIXTURE_BY_ID,
  newStoredMatch,
  participantRiders,
  RIDER_BY_ID,
  setupOf,
} from "./match-setup";
import { riderRatingsSchema, type RiderRatings } from "@/sports/speedway/types/rider-ratings";
import { squadRulesOf } from "./match-format";
import { isNationCompetition } from "./participants";
import { applySubstitutions } from "./substitution-draft";
import { nationSquadsOf } from "./national-squad-store";
import { dropCoachMoves, finishMatchByCoach, playHeatByCoach } from "./match-coach";
import { getCupRuntime } from "./cup/resolve-fixture";
import { resolveLeagueStages } from "./league/resolve";
import { NATION_GAMES_TAG, resolveNationGames } from "./nation-games";
import { canRewind } from "./resolve-fixture";
import { validateSquad } from "./lineup-draft";
import { openMatch } from "./open-match";
import {
  clearMatches,
  getRow,
  getRows,
  removeMatch,
  saveMatch,
  saveMatches,
  readSummariesByPrefix,
  type StoredMatch,
} from "./results-store";
import { getSuperCupRuntime } from "./supercup/runtime";
import { assertSeasonWritable } from "./season-store";
import { ownerOff } from "./sim-access";
import { isSimEnabled } from "./sim-config";
import { isFinished } from "./stats";
import {
  matchCapabilities,
  SIM_UNAVAILABLE_ERROR,
  type MatchCapabilities,
} from "./match-capabilities";
import { readAutoIds, saveManual, saveOrders } from "./live/store";

/**
 * Null when the owner may use the test tools, otherwise the error to return. Returned, not thrown:
 * in production Next.js hides the message of a thrown error and the page shows an error screen.
 */
async function guard(): Promise<ActionResult | null> {
  if (!isSimEnabled()) {
    return { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };
  }
  return ownerOff();
}

const refresh = () => revalidatePath("/", "layout");

type ActionResult = { ok: true } | { ok: false; error: string };

/** Null when the match allows it; otherwise the error to return (not thrown, like other validation errors). */
async function locked(
  fixtureId: string,
  need: keyof MatchCapabilities,
): Promise<ActionResult | null> {
  if (!matchCapabilities(fixtureId)[need]) return { ok: false, error: SIM_UNAVAILABLE_ERROR };
  if (need === "simulate" && (await readAutoIds([fixtureId])).has(fixtureId)) {
    return { ok: false, error: "This match is in Auto mode. Switch it to Simulate first." };
  }
  return null;
}

/** The riders each side of a stored match can field: a club's own, or a nation's. */
function poolsOf(match: StoredMatch) {
  const competitionId = FIXTURE_BY_ID.get(match.fixtureId)?.competitionId ?? "";
  const { homeId, awayId } = clubsOfMatch(match);
  return {
    competitionId,
    home: participantRiders(competitionId, homeId),
    away: participantRiders(competitionId, awayId),
  };
}

/** Saves the lineup changes made in the UI into the match, so the engine rides who the player picked. */
function applyLineup(match: StoredMatch, squads: Record<Side, string[]>) {
  if (match.heats.length > 0) throw new Error("The squad can only change before the first heat");
  const { competitionId, ...pools } = poolsOf(match);
  const { size, juniors } = squadRulesOf(competitionId);
  const foreign = isNationCompetition(competitionId)
    ? "Rider is not from this nation"
    : "Rider is not in this club";

  for (const side of ["home", "away"] as const) {
    const ids = [...squads[side]];
    if (ids.length !== size) {
      throw new Error(`Invalid squad for ${side}: expected ${size} riders, got ${ids.length}`);
    }
    const pool = pools[side];
    const inPool = new Set(pool.map((r) => r.id));
    for (const id of ids) {
      if (!inPool.has(id)) throw new Error(foreign);
    }
    const validation = validateSquad(
      ids,
      new Map(pool.map((r) => [r.id, { age: r.age }])),
      juniors,
    );
    if (!validation.ok) throw new Error(validation.reason);
    match.squads[side] = ids;
  }
}

function applyDraft(match: StoredMatch, draft?: LineupDraft) {
  if (!draft) return;
  const { competitionId, ...pools } = poolsOf(match);
  const { juniors } = squadRulesOf(competitionId);

  for (const side of ["home", "away"] as const) {
    const sideDraft = draft.squads?.[side];

    if (!sideDraft) continue;
    const riders = new Map(pools[side].map((r) => [r.id, { age: r.age }]));
    const ids = [...match.squads[side]];
    for (const [slot, riderId] of Object.entries(sideDraft)) {
      const slotIndex = Number(slot) - 1;
      if (Number.isNaN(slotIndex) || slotIndex < 0 || slotIndex >= ids.length) {
        throw new Error(`Invalid squad slot ${slot}`);
      }
      const next = [...ids];
      const current = next[slotIndex];
      if (current === riderId) continue;
      const otherIndex = next.indexOf(riderId);
      if (otherIndex >= 0 && otherIndex !== slotIndex) {
        [next[slotIndex], next[otherIndex]] = [next[otherIndex], next[slotIndex]];
      } else {
        next[slotIndex] = riderId;
      }
      const validation = validateSquad(next, riders, juniors);
      if (!validation.ok) throw new Error(validation.reason);
      ids.splice(0, ids.length, ...next);
    }
    match.squads[side] = ids;
  }

  applySubstitutions(match, draft.substitutions);
}

/** Applies the draft; a broken rule is an error result (shown to the player), not an exception. */
function tryApplyDraft(match: StoredMatch, draft?: LineupDraft): ActionResult | null {
  try {
    applyDraft(match, draft);
    return null;
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Invalid lineup" };
  }
}

export async function saveLineupAction(
  fixtureId: string,
  squads: Record<Side, string[]>,
): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "editLineup");
  if (blocked) return blocked;
  try {
    const opened = await openMatch(fixtureId);
    if (!opened.ok) return opened;
    const match = opened.match;
    if (match.heats.length > 0) {
      return { ok: false, error: "The squad can only change before the first heat" };
    }
    applyLineup(match, squads);
    // In Auto only the cron writes the match: the squad waits in the orders until heat 1.
    if ((await readAutoIds([fixtureId])).has(fixtureId)) {
      await assertSeasonWritable();
      await saveOrders(
        (["home", "away"] as const).flatMap((side) =>
          match.squads[side].map((riderId, index) => ({
            fixtureId,
            type: "squad" as const,
            side,
            heat: 0,
            position: index + 1,
            riderId,
            subKind: null,
            status: "pending" as const,
            reason: null,
          })),
        ),
      );
    } else {
      await saveMatch(match);
    }
    refresh();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not save the lineup",
    };
  }
}

/**
 * Sets the skills and the form of one rider for this match (test tool). Heats already ridden stay as they
 * are, the next ones use the new values. The coach sees them too, like any other rider's skills.
 */
export async function saveRiderRatingsAction(
  fixtureId: string,
  riderId: string,
  ratings: RiderRatings,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "editLineup");
  if (blocked) return blocked;
  if ((await readAutoIds([fixtureId])).has(fixtureId)) {
    return { ok: false, error: "This match is in Auto mode. Switch it to Simulate first." };
  }
  if (!RIDER_BY_ID.has(riderId)) return { ok: false, error: "Unknown rider" };
  const parsed = riderRatingsSchema.safeParse(ratings);
  if (!parsed.success) return { ok: false, error: "Skills must be whole numbers from 30 to 100" };

  const opened = await openMatch(fixtureId);
  if (!opened.ok) return opened;
  const { match } = opened;
  match.riderOverrides = { ...match.riderOverrides, [riderId]: parsed.data };
  await saveMatch(match);
  refresh();
  return { ok: true };
}

/** Start: run the next heat of the match. */
export async function startHeatAction(
  fixtureId: string,
  lineup?: LineupDraft,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "simulate");
  if (blocked) return blocked;
  const opened = await openMatch(fixtureId);
  if (!opened.ok) return opened;
  const { match } = opened;
  if (isFinished(match)) return { ok: true };
  const invalid = tryApplyDraft(match, lineup);
  if (invalid) return invalid;
  playHeatByCoach(match);
  await saveMatch(match);
  refresh();
  return { ok: true };
}

/** Set: the next heat with a result chosen by hand. `positions[gate - 1]` = finishing position 1-4. */
export async function setHeatAction(
  fixtureId: string,
  positions: number[],
  lineup?: LineupDraft,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "simulate");
  if (blocked) return blocked;
  const opened = await openMatch(fixtureId);
  if (!opened.ok) return opened;
  const { match } = opened;
  if (isFinished(match)) return { ok: true };
  const invalid = tryApplyDraft(match, lineup);
  if (invalid) return invalid;
  match.heats.push(setNextHeat(setupOf(match), match.heats, positions));
  await saveMatch(match);
  refresh();
  return { ok: true };
}

/** Takes back the last heat (test tool). */
export async function undoHeatAction(fixtureId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "simulate");
  if (blocked) return blocked;
  const rewind = await canRewind(fixtureId);
  if (!rewind.ok) return rewind;
  const { data: match } = await getRow(fixtureId);
  if (!match) return { ok: true };
  match.heats.pop();
  dropCoachMoves(match);
  if (match.heats.length === 0) await removeMatch(fixtureId, false);
  else await saveMatch(match);
  refresh();
  return { ok: true };
}

/** Simulate match: run every heat that is left. */
export async function simulateMatchAction(
  fixtureId: string,
  lineup?: LineupDraft,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "simulate");
  if (blocked) return blocked;
  const opened = await openMatch(fixtureId);
  if (!opened.ok) return opened;
  const { match } = opened;
  const invalid = tryApplyDraft(match, lineup);
  if (invalid) return invalid;
  finishMatchByCoach(match);
  await saveMatch(match);
  refresh();
  return { ok: true };
}

/** Throws the match away; the next run of it is a different match. */
export async function resetMatchAction(fixtureId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const blocked = await locked(fixtureId, "simulate");
  if (blocked) return blocked;
  const rewind = await canRewind(fixtureId);
  if (!rewind.ok) return rewind;
  await removeMatch(fixtureId, true);
  refresh();
  return { ok: true };
}

/** Simulate round: every unfinished match of this matchday in the leagues of the group ("" = all). */
export async function simulateRoundAction(group: string, matchday: number) {
  const denied = await guard();
  if (denied) return denied;
  const leagues = resolveLeagueIds(group || undefined);
  const fixtures = [...SEASON_FIXTURES, ...LEAGUE_FINAL_FIXTURES].filter(
    (f) => f.matchday === matchday && leagues.includes(f.competitionId),
  );
  // Clubs of the final stages come from the regular season tables.
  const { participants } = resolveLeagueStages(
    await readSummariesByPrefix(leagues.map((league) => `${league}-`)),
  );

  // One read for the whole round, one write for everything that changed.
  const rows = await getRows(fixtures.map((f) => f.id));
  const auto = await readAutoIds(fixtures.map((f) => f.id));
  const changed: StoredMatch[] = [];
  for (const fixture of fixtures) {
    // Matches in Auto mode belong to the cron.
    if (auto.has(fixture.id)) continue;
    const row = rows.get(fixture.id);
    const clubs = participants.get(fixture.id);
    // A final stage match whose clubs are not known yet.
    if (!row?.data && !fixture.homeId && !clubs) continue;
    const match = row?.data ?? newStoredMatch(fixture.id, row?.attempt ?? 0, clubs);
    if (match.heats.length >= MATCH_HEATS) continue;
    finishMatchByCoach(match);
    changed.push(match);
  }
  await saveMatches(changed);
  refresh();
}

/** Simulate round for Nation League, Junior or Games: every unfinished match of this matchday. */
export async function simulateNationRoundAction(
  competitionId: "nation-league" | "nation-junior" | "nation-games",
  matchday: number,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const isGames = competitionId === NATION_GAMES_TAG;
  const fixtures = (isGames ? NATION_GAMES_FIXTURES : SEASON_FIXTURES).filter(
    (f) => f.competitionId === competitionId && f.matchday === matchday,
  );
  // Nations of the Games knockout come from the results of the previous stage.
  const drawn = isGames
    ? resolveNationGames(await readSummariesByPrefix([`${NATION_GAMES_TAG}-`])).participants
    : undefined;
  const playable = fixtures.flatMap((fixture) => {
    const nations = drawn ? drawn.get(fixture.id) : fixture;
    return nations ? [{ id: fixture.id, homeId: nations.homeId, awayId: nations.awayId }] : [];
  });
  if (playable.length === 0) {
    return { ok: false, error: "Nothing to simulate: the previous stage is not finished" };
  }
  const nationSquads = await nationSquadsOf(competitionId, [
    ...new Set(playable.flatMap((f) => [f.homeId, f.awayId])),
  ]);

  const rows = await getRows(playable.map((f) => f.id));
  const changed: StoredMatch[] = [];
  for (const fixture of playable) {
    const row = rows.get(fixture.id);
    const match = row?.data ?? newStoredMatch(fixture.id, row?.attempt ?? 0, fixture, nationSquads);
    if (match.heats.length >= MATCH_HEATS) continue;
    finishMatchByCoach(match);
    changed.push(match);
  }
  await saveMatches(changed);
  refresh();
  return { ok: true };
}

/** Removes every result of the season. */
export async function resetSeasonAction() {
  const denied = await guard();
  if (denied) return denied;
  await clearMatches();
  // Without results nothing may start by itself.
  await saveManual([...FIXTURE_BY_ID.keys()]);
  refresh();
}

/** Simulate cup round: every match of the round whose pair is already drawn (both legs). */
export async function simulateCupRoundAction(roundId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const { participants } = await getCupRuntime();
  const fixtures = CUP_FIXTURES.filter((f) => f.stage === roundId && participants.has(f.id));
  if (fixtures.length === 0)
    return { ok: false, error: "Nothing to simulate: the draw is pending" };

  const rows = await getRows(fixtures.map((f) => f.id));
  const changed: StoredMatch[] = [];
  for (const fixture of fixtures) {
    const row = rows.get(fixture.id);
    const match =
      row?.data ?? newStoredMatch(fixture.id, row?.attempt ?? 0, participants.get(fixture.id)!);
    if (match.heats.length >= MATCH_HEATS) continue;
    finishMatchByCoach(match);
    changed.push(match);
  }
  await saveMatches(changed);
  refresh();
  return { ok: true };
}

/** Simulate SuperCup round: every match of the round whose pair is known (both legs). */
export async function simulateSuperCupRoundAction(roundId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const { bracket } = await getSuperCupRuntime();
  const fixtures = SUPERCUP_FIXTURES.filter(
    (f) => f.stage === roundId && bracket.participants.has(f.id),
  );
  if (fixtures.length === 0)
    return { ok: false, error: "Nothing to simulate: pairs are not known" };

  const rows = await getRows(fixtures.map((f) => f.id));
  const changed: StoredMatch[] = [];
  for (const fixture of fixtures) {
    const row = rows.get(fixture.id);
    const match =
      row?.data ??
      newStoredMatch(fixture.id, row?.attempt ?? 0, bracket.participants.get(fixture.id)!);
    if (match.heats.length >= MATCH_HEATS) continue;
    finishMatchByCoach(match);
    changed.push(match);
  }
  await saveMatches(changed);
  refresh();
  return { ok: true };
}
