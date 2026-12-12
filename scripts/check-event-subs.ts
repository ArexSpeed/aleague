import assert from "node:assert/strict";

import { NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import {
  eventStarts,
  isEventTactical,
  playEventHeat,
  setEventHeat,
  validateEventSubstitution,
  type EventPlayedHeat,
} from "../sports/speedway/engine/v1/event";
import { autoPickSquad, squadKindOf } from "../sports/speedway/sim/national-squad";
import {
  eventSetupOf,
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import { changeEventSubstitution } from "../sports/speedway/sim/team-event/substitute";
import { buildEventMatchView } from "../sports/speedway/sim/team-event/view";

/** Substitutions of Nation Fours and Pairs: rules (engine) and planning (sim). Pure: no database. */

const startOf = (id: string) => {
  const fixture = TEAM_EVENT_FIXTURE_BY_ID.get(id)!;
  const nations = knownNations(fixture)!;
  const kind = squadKindOf(fixture.competitionId);
  const stored = newStoredTeamEvent({
    fixture,
    attempt: 0,
    luck: 1,
    nations,
    nationSquads: Object.fromEntries(nations.map((c) => [c, autoPickSquad(c, kind)])),
  });
  return { fixture, stored };
};

const error = (check: { ok: boolean } & { error?: string }) => (check.ok ? null : check.error);

// ---- Fours -------------------------------------------------------------------------------------
{
  const { fixture, stored } = startOf("nation-fours-semi-1");
  const setup = eventSetupOf(stored, fixture);
  const rider = (team: number, slot: number) => setup.teams[team]![slot - 1]!;
  const played: EventPlayedHeat[] = [];

  assert.equal(
    error(validateEventSubstitution(setup, played, 1, 1, { rider: rider(0, 5), kind: "normal" })),
    null,
  );
  assert.match(
    error(validateEventSubstitution(setup, played, 1, 1, { rider: rider(0, 3), kind: "normal" }))!,
    /Only the reserve/,
  );
  assert.match(
    error(validateEventSubstitution(setup, played, 1, 1, { rider: rider(1, 5), kind: "normal" }))!,
    /not in the squad/,
  );
  assert.match(
    error(validateEventSubstitution(setup, played, 1, 1, { rider: rider(0, 1), kind: "normal" }))!,
    /cannot replace himself/,
  );
  assert.match(
    error(validateEventSubstitution(setup, played, 17, 1, { rider: rider(0, 5), kind: "normal" }))!,
    /ranking/,
  );
  assert.match(
    error(validateEventSubstitution(setup, played, 1, 1, { rider: rider(0, 3), kind: "tactic" }))!,
    /allowed from heat 5|deficit/,
  );

  let planned = setup;
  const aHeats: { heat: number; gate: number }[] = [];
  for (let heat = 1; heat <= 16; heat++) {
    eventStarts(setup, [], heat).forEach((start, i) => {
      if (start.team === 0 && start.slot === 1) aHeats.push({ heat, gate: i + 1 });
    });
  }
  assert.ok(aHeats.length >= 4);

  const hand = (positions: number[]) => played.push(setEventHeat(setup, played, positions));
  // Heats 1-6 by hand: team D wins, B is 2nd, A 3rd, C 4th. B ends 6 points behind the leader.
  const finishOrder = [3, 1, 0, 2];
  for (let heat = 1; heat <= 6; heat++) {
    const teams = eventStarts(setup, played, heat).map((start) => start.team);
    played.push(
      setEventHeat(
        setup,
        played,
        teams.map((team) => finishOrder.indexOf(team) + 1),
      ),
    );
  }
  const totals = [0, 0, 0, 0];
  for (const h of played) h.teamPoints.forEach((p, t) => (totals[t]! += p));
  assert.equal(Math.max(...totals) - totals[1]!, 6, "team B trails by 6");

  const gateOfB = eventStarts(setup, played, 7).findIndex((s) => s.team === 1) + 1;
  assert.ok(gateOfB > 0, "team B rides heat 7");
  const tactic = { rider: rider(1, 1), kind: "tactic" as const };
  assert.equal(error(validateEventSubstitution(setup, played, 7, gateOfB, tactic)), null);
  assert.match(
    error(
      validateEventSubstitution(setup, played, 7, gateOfB, { rider: rider(1, 5), kind: "tactic" }),
    )!,
    /one of the starters/,
  );
  const gateOfB9 = eventStarts(setup, played, 9).findIndex((s) => s.team === 1) + 1;
  assert.match(
    error(
      validateEventSubstitution(setup, played, 9, gateOfB9, { rider: rider(1, 1), kind: "tactic" }),
    )!,
    /only for the next heat|replace himself/,
  );
  const leaderGate = eventStarts(setup, played, 7).findIndex((s) => s.team === 3) + 1;
  assert.match(
    error(
      validateEventSubstitution(setup, played, 7, leaderGate, {
        rider: rider(3, 1),
        kind: "tactic",
      }),
    )!,
    /deficit|replace himself/,
  );

  const withTactic = { ...setup, substitutions: { 7: { [gateOfB]: tactic } } };
  const teams7 = eventStarts(withTactic, played, 7).map((start) => start.team);
  const heat7 = setEventHeat(
    withTactic,
    played,
    teams7.map((team) => finishOrder.indexOf(team) + 1),
  );
  played.push(heat7);
  const tacticalRide = heat7.riders.find((r) => r.gate === gateOfB)!;
  assert.equal(tacticalRide.riderId, tactic.rider.id);
  assert.equal(tacticalRide.substitution, "tactic");
  assert.equal(tacticalRide.team, 1);
  assert.equal(isEventTactical(setup, played, tactic.rider.id), true);

  const gateOfB8 = eventStarts(setup, played, 8).findIndex((s) => s.team === 1) + 1;
  assert.match(
    error(validateEventSubstitution(setup, played, 8, gateOfB8, tactic))!,
    /already tactical|replace himself/,
  );

  const reserveA = { rider: rider(0, 5), kind: "normal" as const };
  const fresh: EventPlayedHeat[] = [];
  const own = aHeats.slice(0, 6);
  for (const [i, { heat, gate }] of own.entries()) {
    const check = validateEventSubstitution(planned, fresh, heat, gate, reserveA);
    if (i < 5) {
      assert.equal(error(check), null, `reserve ride ${i + 1}`);
      planned = {
        ...planned,
        substitutions: { ...planned.substitutions, [heat]: { [gate]: reserveA } },
      };
    } else {
      assert.match(error(check)!, /at most 5/);
    }
  }
  const first = own[0]!;
  const ridden = playEventHeat(planned, []);
  assert.equal(ridden.number, 1);
  assert.equal(ridden.riders.find((r) => r.gate === first.gate)!.riderId, reserveA.rider.id);
  assert.equal(ridden.riders.find((r) => r.gate === first.gate)!.substitution, "normal");
}

// ---- Pairs -------------------------------------------------------------------------------------
{
  const { fixture, stored } = startOf("nation-pairs-final");
  const setup = eventSetupOf(stored, fixture);
  const reserve = setup.teams[0]![2]!;
  assert.match(
    error(
      validateEventSubstitution(setup, [], 1, 1, { rider: setup.teams[0]![1]!, kind: "tactic" }),
    )!,
    /not used/,
  );
  assert.equal(
    error(validateEventSubstitution(setup, [], 1, 1, { rider: reserve, kind: "normal" })),
    null,
  );

  const rides: { heat: number; gate: number }[] = [];
  for (let heat = 1; heat <= 28; heat++) {
    const start = eventStarts(setup, [], heat).findIndex((s) => s.team === 0 && s.slot === 1);
    if (start >= 0) rides.push({ heat, gate: start + 1 });
  }
  let planned = setup;
  rides.slice(0, 6).forEach(({ heat, gate }, i) => {
    const check = validateEventSubstitution(planned, [], heat, gate, {
      rider: reserve,
      kind: "normal",
    });
    if (i < 5) {
      assert.equal(error(check), null);
      planned = {
        ...planned,
        substitutions: {
          ...planned.substitutions,
          [heat]: { [gate]: { rider: reserve, kind: "normal" } },
        },
      };
    } else {
      assert.match(error(check)!, /at most 5/);
    }
  });
}

// ---- Planning in a stored match + the page data -------------------------------------------------
{
  const { fixture, stored } = startOf("nation-fours-semi-1");
  const reserveId = stored.squads[0]![4]!;
  const asked = { fixture, stored, heat: 1, gate: 1, riderId: reserveId, kind: "normal" as const };

  const planned = changeEventSubstitution(asked);
  assert.ok(planned.ok);
  stored.substitutions = (
    planned as { substitutions: NonNullable<typeof stored.substitutions> }
  ).substitutions;
  const reloaded = JSON.parse(JSON.stringify(stored)) as typeof stored;
  const view = buildEventMatchView(fixture, reloaded, NATION_EVENT_FIXTURES);
  const heat1 = view.heats[0]!;
  assert.equal(heat1.starts[0]!.riderId, reserveId);
  assert.equal(heat1.starts[0]!.substitution, "normal");
  assert.equal(heat1.change![0]!.current!.riderId, reserveId);
  assert.ok(heat1.change![0]!.choices.some((c) => c.kind === "tactic" && !c.allowed && c.hint));
  assert.equal(view.heats[16]!.change, null);

  const ridden = playEventHeat(eventSetupOf(reloaded, fixture), []);
  assert.equal(ridden.riders[0]!.riderId, reserveId);
  reloaded.heats.push(ridden);
  const after = buildEventMatchView(fixture, reloaded, NATION_EVENT_FIXTURES);
  assert.equal(after.heats[0]!.change, null);
  assert.equal(changeEventSubstitution({ ...asked, stored: reloaded, riderId: null }).ok, false);

  const idle = startOf("nation-fours-semi-1").stored;
  idle.substitutions = (
    planned as { substitutions: NonNullable<typeof stored.substitutions> }
  ).substitutions;
  const back = changeEventSubstitution({
    fixture,
    stored: idle,
    heat: 1,
    gate: 1,
    riderId: null,
    kind: "normal",
  });
  assert.ok(back.ok);
  assert.deepEqual((back as { substitutions: object }).substitutions, {});
  const bad = changeEventSubstitution({
    ...asked,
    stored: startOf("nation-fours-semi-1").stored,
    riderId: stored.squads[0]![1]!,
  });
  assert.equal(bad.ok, false);
}

console.log("check-event-subs: OK");
