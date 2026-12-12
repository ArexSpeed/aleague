import assert from "node:assert/strict";

import { NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { finishEvent, getEventFormat } from "../sports/speedway/engine/v1/event";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import {
  eventSetupOf,
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import { buildEventMatchView, eventFastestHeat } from "../sports/speedway/sim/team-event/view";

/** Checks Step 1 additions to EventMatchView: rider runs, heat totals, eventFastestHeat. */

const fixtures = NATION_EVENT_FIXTURES;
const startOf = (id: string) => {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(id)!;
  const nations = knownNations(fixture)!;
  const kind = squadKindOf(fixture.competitionId);
  return {
    fixture,
    stored: newStoredTeamEvent({
      fixture,
      attempt: 0,
      luck: 1,
      nations,
      nationSquads: Object.fromEntries(nations.map((c) => [c, autoPickSquad(c, kind)])),
    }),
  };
};

for (const id of ["nation-fours-semi-1", "nation-junior-pairs-final"]) {
  const { fixture, stored } = startOf(id);
  const format = getEventFormat(fixture.matchFormat);

  // Before heat 1: no runs, null totals, no fastest heat.
  const fresh = buildEventMatchView(fixture, stored, fixtures);
  assert.equal(eventFastestHeat(fresh), null);
  assert.ok(fresh.riders.every((r) => r.runs.length === 0));
  assert.ok(fresh.heats.every((h) => h.totals.every((t) => t === null)));

  const allHeats = finishEvent(eventSetupOf(stored, fixture));

  // After tableHeats (all 20 in Fours, 28 in Pairs): last played heat totals match standings.
  const tableDone = { ...stored, heats: allHeats.slice(0, format.tableHeats) };
  const tableView = buildEventMatchView(fixture, tableDone, fixtures);
  const lastTableHeat = tableView.heats[format.tableHeats - 1]!;
  assert.equal(lastTableHeat.played, true);
  const standingByTeam = new Map(tableView.standings.map((s) => [s.team, s.points]));
  lastTableHeat.starts.forEach((start, idx) => {
    assert.notEqual(start.team, null);
    assert.equal(lastTableHeat.totals[idx], standingByTeam.get(start.team!));
  });

  // Finished match (including extra heats in Pairs): rider runs match points/rides, fastest heat is valid.
  const fullDone = { ...stored, heats: allHeats };
  const fullView = buildEventMatchView(fixture, fullDone, fixtures);

  for (const rider of fullView.riders) {
    assert.equal(rider.runs.length, rider.rides, `${id} ${rider.riderId} runs.length`);
    const sum = rider.runs.reduce((acc, run) => acc + run.points, 0);
    assert.equal(sum, rider.points, `${id} ${rider.riderId} runs points sum`);
    for (let i = 1; i < rider.runs.length; i++) {
      assert.ok(rider.runs[i]!.heat > rider.runs[i - 1]!.heat, "runs in heat order");
    }
  }

  // Last played heat totals equal cumulative team points from all played heats up to that heat.
  const lastPlayed = fullView.heats[fullView.heatsPlayed - 1]!;
  const teamTotals = new Map<number, number>();
  for (const h of fullView.heats) {
    if (!h.played) continue;
    for (const s of h.starts) {
      if (s.team !== null) {
        teamTotals.set(s.team, (teamTotals.get(s.team) ?? 0) + (s.points ?? 0));
      }
    }
  }
  lastPlayed.starts.forEach((start, idx) => {
    assert.equal(lastPlayed.totals[idx], teamTotals.get(start.team!));
  });

  const fastest = eventFastestHeat(fullView);
  assert.notEqual(fastest, null);
  assert.equal(fastest!.winner.position, 1);
  const minTime = Math.min(
    ...fullView.heats
      .filter((h) => h.played && h.winnerTime !== null)
      .map((h) => h.winnerTime!),
  );
  assert.equal(fastest!.time, minTime);
}

console.log("check-team-event-view: OK");
