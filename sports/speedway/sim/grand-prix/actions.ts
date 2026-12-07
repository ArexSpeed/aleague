"use server";

type ActionResult = { ok: true } | { ok: false; error: string };

export async function startGrandPrixHeatAction(fixtureId: string): Promise<ActionResult> {
  void fixtureId;
  return { ok: false, error: "Grand Prix heat simulation is not started" };
}

export async function setGrandPrixHeatAction(
  fixtureId: string,
  positions: number[],
): Promise<ActionResult> {
  void fixtureId;
  void positions;
  return { ok: false, error: "Grand Prix heat simulation is not started" };
}

export async function simulateGrandPrixTournamentAction(fixtureId: string): Promise<ActionResult> {
  void fixtureId;
  return { ok: false, error: "Grand Prix tournament simulation is not started" };
}
