"use server";

import { revalidatePath } from "next/cache";

import { ensureGrandPrixField, formatOf, getGpeRiderIds } from "@/sports/speedway/api/grand-prix";
import { GRAND_PRIX_DEFINITION as DEF } from "@/sports/speedway/data/season";
import { storedTournamentSchema, type StoredTournament } from "@/sports/speedway/types/individual";
import {
  finishIndividualTournament,
  nextHeatNumber,
  playNextIndividualHeat,
  setNextIndividualHeat,
} from "../individual/play";
import { getRow, removeMatch, saveRecord } from "../results-store";
import { RIDER_BY_ID, toEngineRider } from "../match-setup";
import { isSimEnabled, simLuck } from "../sim-config";
import { ownerOff } from "../sim-access";
import { gpFieldId, gpRoundId, parseGrandPrixId, roundsOf } from "./ids";
import { withGrandPrixResult } from "./result";
import { newStoredGrandPrix } from "./start";

type ActionResult = { ok: true } | { ok: false; error: string };

const refresh = () => revalidatePath("/", "layout");

const failure = (error: unknown): ActionResult => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong",
});

const simOff = async (): Promise<ActionResult | null> =>
  isSimEnabled()
    ? ownerOff()
    : { ok: false, error: "Simulation tools are off. Set SIM_TOOLS=true to use them." };

/** The tournament an id names; throws when it is not a GP round or the GPE of this season. */
function parseTournament(id: string) {
  const parsed = parseGrandPrixId(id);
  if (
    !parsed ||
    !DEF.divisions.includes(parsed.division) ||
    parsed.round < 1 ||
    parsed.round > (parsed.stage === "gpe" ? 1 : roundsOf(DEF, parsed.division))
  ) {
    throw new Error(`Unknown tournament ${id}`);
  }
  return parsed;
}

async function readStored(id: string) {
  const row = await getRow(id);
  if (!row.data) return { attempt: row.attempt, stored: null };
  const parsed = storedTournamentSchema.safeParse(row.data);
  if (!parsed.success) throw new Error("The stored tournament is damaged, reset it");
  return { attempt: row.attempt, stored: parsed.data };
}

function riderOf(riderId: string) {
  const rider = RIDER_BY_ID.get(riderId);
  if (!rider) throw new Error(`Unknown rider ${riderId}`);
  return toEngineRider(rider);
}

/** The GPE cannot be thrown away once the field of the season was built from it. */
async function assertGpeEditable(division: "junior" | "open") {
  const field = await getRow(gpFieldId(division));
  if (field.data) throw new Error("The GP field is already frozen, the GPE can no longer change");
}

/**
 * Runs `change` on the tournament and saves it. A tournament that has not started is created here:
 * the GPE from the national cycles, a round from the frozen field (which is frozen now, if needed).
 */
async function mutate(
  id: string,
  change: (stored: StoredTournament) => void,
): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const { stage, division, round } = parseTournament(id);
    const format = formatOf(stage);
    const { attempt, stored: existing } = await readStored(id);

    let stored = existing;
    if (!stored) {
      if (stage === "gp" && round > 1) {
        const before = await readStored(gpRoundId(division, round - 1));
        if (!before.stored || before.stored.heats.length < format.heatsTotal) {
          return { ok: false, error: `Finish round ${round - 1} first` };
        }
      }
      let riderIds: string[];
      if (stage === "gpe") {
        const riders = await getGpeRiderIds(division);
        if (!riders.ok) return { ok: false, error: riders.reason };
        riderIds = riders.value;
      } else {
        riderIds = (await ensureGrandPrixField(division)).map((entrant) => entrant.riderId);
      }
      stored = newStoredGrandPrix({
        def: DEF,
        stage,
        division,
        round,
        riderIds,
        attempt,
        luck: simLuck(),
      });
    }
    if (nextHeatNumber(stored, format) === null) {
      return { ok: false, error: "The tournament is finished" };
    }

    change(stored);
    await saveRecord(id, withGrandPrixResult(stored, DEF, format));
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Start: simulate the next heat. */
export async function startGrandPrixHeatAction(id: string): Promise<ActionResult> {
  return mutate(id, (stored) => {
    const format = formatOf(parseTournament(id).stage);
    stored.heats.push(playNextIndividualHeat(stored, DEF, riderOf, format));
  });
}

/** Set: the next heat with a result chosen by hand. `positions[gate - 1]` = finishing position 1-4. */
export async function setGrandPrixHeatAction(
  id: string,
  positions: number[],
): Promise<ActionResult> {
  return mutate(id, (stored) => {
    const format = formatOf(parseTournament(id).stage);
    stored.heats.push(setNextIndividualHeat(stored, DEF, positions, format));
  });
}

/** Simulate tournament: ride every heat that is left. */
export async function simulateGrandPrixTournamentAction(id: string): Promise<ActionResult> {
  return mutate(id, (stored) => {
    const format = formatOf(parseTournament(id).stage);
    stored.heats = finishIndividualTournament(stored, DEF, riderOf, format);
  });
}

/** Takes back the last heat; the first heat taken back empties the row. */
export async function undoGrandPrixHeatAction(id: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const { stage, division } = parseTournament(id);
    if (stage === "gpe") await assertGpeEditable(division);
    const { stored } = await readStored(id);
    if (!stored || stored.heats.length === 0) {
      return { ok: false, error: "There is no heat to take back" };
    }
    stored.heats.pop();
    if (stored.heats.length === 0) await removeMatch(id, false);
    else await saveRecord(id, withGrandPrixResult(stored, DEF, formatOf(stage)));
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/** Throws the tournament away; the next run of it is a different tournament (new start numbers). */
export async function resetGrandPrixTournamentAction(id: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const { stage, division } = parseTournament(id);
    if (stage === "gpe") await assertGpeEditable(division);
    await removeMatch(id, true);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Throws away the whole GP season of a division: every round and the frozen field of 16. The GPE and
 * the national cycles stay, so the next round 1 builds the field again from them with the current rules
 * (for example a junior who is too old no longer keeps a place from last season's table).
 */
export async function resetGrandPrixSeasonAction(division: string): Promise<ActionResult> {
  const off = await simOff();
  if (off) return off;
  try {
    const parsed = DEF.divisions.find((item) => item === division);
    if (!parsed) throw new Error(`Unknown division ${division}`);

    for (let round = 1; round <= roundsOf(DEF, parsed); round += 1) {
      const id = gpRoundId(parsed, round);
      // Only rounds that have a result: an empty one has nothing to throw away.
      if ((await getRow(id)).data) await removeMatch(id, true);
    }
    const fieldId = gpFieldId(parsed);
    if ((await getRow(fieldId)).data) await removeMatch(fieldId, false);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
