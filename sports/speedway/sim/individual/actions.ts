"use server";

import { revalidatePath } from "next/cache";

import {
  ensureCycle,
  ensureCycles,
  resetCycleRiders,
  saveCycleRiders,
} from "@/sports/speedway/api/individual";
import { INDIVIDUAL_DEFINITION as DEFINITION, NATIONS } from "@/sports/speedway/data/season";
import {
  individualDivisionSchema,
  storedTournamentSchema,
  type StoredTournament,
} from "@/sports/speedway/types/individual";
import { RIDER_BY_ID, toEngineRider } from "../match-setup";
import { getRow, getRows, removeMatch, saveRecord, saveRecords } from "../results-store";
import { isSimEnabled, simLuck } from "../sim-config";
import { ownerOff } from "../sim-access";
import { tournamentsOf } from "./definition";
import { individualFixtureId, parseIndividualFixtureId } from "./fixtures";
import {
  finishIndividualTournament,
  nextHeatNumber,
  playNextIndividualHeat,
  setNextIndividualHeat,
} from "./play";
import { withResult } from "./result";
import { newStoredTournament } from "./start";

type ActionResult = { ok: true } | { ok: false; error: string };

const refresh = () => revalidatePath("/", "layout");

/** Saves the hand-picked riders of a cycle. Only until the first heat; the api checks the rules. */
export async function saveIndividualSquadAction(
  country: string,
  division: string,
  riderIds: string[],
): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;
  const parsed = individualDivisionSchema.safeParse(division);
  if (!parsed.success) return { ok: false, error: `Unknown division ${division}` };
  const problems = await saveCycleRiders(country, parsed.data, riderIds);
  if (problems.length) return { ok: false, error: problems.join(". ") };
  refresh();
  return { ok: true };
}

/** Drops the hand-picked riders: the cycle goes back to the automatic pick. */
export async function resetIndividualSquadAction(
  country: string,
  division: string,
): Promise<ActionResult> {
  const denied = await ownerOff();
  if (denied) return denied;
  const parsed = individualDivisionSchema.safeParse(division);
  if (!parsed.success) return { ok: false, error: `Unknown division ${division}` };
  const problems = await resetCycleRiders(country, parsed.data);
  if (problems.length) return { ok: false, error: problems.join(". ") };
  refresh();
  return { ok: true };
}

// --- Tournament simulation (test tools, SIM_TOOLS). Every action returns an ActionResult, none throws. ---

const failure = (error: unknown): ActionResult => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong",
});

const simOff = async (): Promise<ActionResult | null> =>
  isSimEnabled()
    ? ownerOff()
    : { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };

/** The tournament a fixture id names; throws when it is not one of this competition's tournaments. */
function parseTournament(fixtureId: string) {
  const parsed = parseIndividualFixtureId(fixtureId);
  if (
    !parsed ||
    parsed.competitionId !== DEFINITION.id ||
    parsed.tournament < 1 ||
    parsed.tournament > tournamentsOf(DEFINITION, parsed.division) ||
    !DEFINITION.divisions.includes(parsed.division)
  ) {
    throw new Error(`Unknown tournament ${fixtureId}`);
  }
  return parsed;
}

function parseStored(data: unknown): StoredTournament {
  const parsed = storedTournamentSchema.safeParse(data);
  if (!parsed.success) throw new Error("The stored tournament is damaged, reset it");
  return parsed.data;
}

/** The stored tournament (null = not started) and the reset counter of its row. */
async function readStored(fixtureId: string) {
  const row = await getRow(fixtureId);
  if (!row.data) return { attempt: row.attempt, stored: null };
  return { attempt: row.attempt, stored: parseStored(row.data) };
}

function riderOf(riderId: string) {
  const rider = RIDER_BY_ID.get(riderId);
  if (!rider) throw new Error(`Unknown rider ${riderId}`);
  return toEngineRider(rider);
}

/**
 * Runs `change` on the tournament and saves it. A tournament that has not started is created here,
 * which also freezes the riders of its cycle (`ensureCycle`).
 */
async function mutate(
  fixtureId: string,
  change: (stored: StoredTournament) => void,
): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const { country, division, tournament } = parseTournament(fixtureId);
    const { attempt, stored: existing } = await readStored(fixtureId);

    let stored = existing;
    if (!stored) {
      const cycle = await ensureCycle(country, division);
      stored = newStoredTournament({
        def: DEFINITION,
        country,
        division,
        tournament,
        riderIds: cycle.riderIds,
        attempt,
        luck: simLuck(),
      });
    }
    if (nextHeatNumber(stored) === null) return { ok: false, error: "The tournament is finished" };

    change(stored);
    await saveRecord(fixtureId, withResult(stored, DEFINITION));
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Start: simulate the next heat. Heat 21 waits for heat 20, heat 22 for heat 21 (heats go in order). */
export async function startIndividualHeatAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored) => {
    stored.heats.push(playNextIndividualHeat(stored, DEFINITION, riderOf));
  });
}

/** Set: the next heat with a result chosen by hand. `positions[gate - 1]` = finishing position 1-4. */
export async function setIndividualHeatAction(
  fixtureId: string,
  positions: number[],
): Promise<ActionResult> {
  return mutate(fixtureId, (stored) => {
    stored.heats.push(setNextIndividualHeat(stored, DEFINITION, positions));
  });
}

/** Simulate tournament: ride every heat that is left, up to the final. */
export async function simulateIndividualTournamentAction(fixtureId: string): Promise<ActionResult> {
  return mutate(fixtureId, (stored) => {
    stored.heats = finishIndividualTournament(stored, DEFINITION, riderOf);
  });
}

/**
 * Simulate round: tournament `round` of every nation's cycle in the division.
 * Everything is read and written in batches, not tournament by tournament.
 */
export async function simulateIndividualRoundAction(
  division: string,
  round: number,
): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const parsed = individualDivisionSchema.safeParse(division);
    if (!parsed.success) return { ok: false, error: `Unknown division ${division}` };

    const fixtures = NATIONS.map((nation) => {
      const country = nation.code.toLowerCase();
      const id = individualFixtureId(DEFINITION.id, country, parsed.data, round);
      parseTournament(id);
      return { country, id };
    });
    const rows = await getRows(fixtures.map((fixture) => fixture.id));
    const open = fixtures.flatMap((fixture) => {
      const row = rows.get(fixture.id);
      const stored = row?.data ? parseStored(row.data) : null;
      if (stored && nextHeatNumber(stored) === null) return [];
      return [{ ...fixture, stored, attempt: row?.attempt ?? 0 }];
    });
    if (!open.length) return { ok: false, error: `Round ${round} is already finished` };

    const cycles = await ensureCycles(
      open.filter((fixture) => !fixture.stored).map((fixture) => fixture.country),
      parsed.data,
    );
    const records = open.map(({ country, id, stored: existing, attempt }) => {
      const stored =
        existing ??
        newStoredTournament({
          def: DEFINITION,
          country,
          division: parsed.data,
          tournament: round,
          riderIds: cycles.get(country)!.riderIds,
          attempt,
          luck: simLuck(),
        });
      stored.heats = finishIndividualTournament(stored, DEFINITION, riderOf);
      return { id, data: withResult(stored, DEFINITION) };
    });
    await saveRecords(records);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Takes back the last heat. The first heat taken back empties the row, so the riders can be edited again. */
export async function undoIndividualHeatAction(fixtureId: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    parseTournament(fixtureId);
    const { stored } = await readStored(fixtureId);
    if (!stored || stored.heats.length === 0)
      return { ok: false, error: "There is no heat to take back" };

    stored.heats.pop();
    if (stored.heats.length === 0) await removeMatch(fixtureId, false);
    else await saveRecord(fixtureId, withResult(stored, DEFINITION));
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Throws the tournament away; the next run of it is a different tournament (new start numbers). */
export async function resetIndividualTournamentAction(fixtureId: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    parseTournament(fixtureId);
    await removeMatch(fixtureId, true);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
