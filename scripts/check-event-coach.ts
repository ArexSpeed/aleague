/**
 * The coach of the multi-team matches (engine/v1/event/coach.ts) on the real riders.
 *
 *   pnpm dlx tsx scripts/check-event-coach.ts
 */
import assert from "node:assert/strict";

import { CLUBS } from "../sports/speedway/data/season";
import { createRng, overall, rollDayForm, surfaceOf } from "../sports/speedway/engine/v1";
import {
  eventReserveSlot,
  eventTotals,
  finishEvent,
  finishEventWithCoach,
  FOUR_TEAM,
  PAIRS_6,
  PAIRS_8,
  REGIO_4TEAM,
  type EventFormat,
  type EventSetup,
} from "../sports/speedway/engine/v1/event";
import { clubRiders, toEngineRider } from "../sports/speedway/sim/match-setup";

const MATCHES = 40;

function setupOf(format: EventFormat, index: number): EventSetup {
  const seed = `event-coach:${format.id}:${index}`;
  const rng = createRng(seed);
  const clubs = [...CLUBS];
  const teams = Array.from({ length: format.teams }, () => {
    const club = clubs.splice(Math.floor(rng() * clubs.length), 1)[0]!;
    return clubRiders(club.id)
      .map(toEngineRider)
      .sort((a, b) => overall(b) - overall(a))
      .slice(0, format.startersPerTeam + 1)
      .map((rider) => ({ ...rider, dayForm: rollDayForm(seed, rider.id) }));
  });
  const stadium = CLUBS[0]!.stadium;
  return {
    seed,
    format,
    conditions: {
      trackLength: stadium.trackLength,
      surface: surfaceOf(stadium.surface),
      weather: "sun",
    },
    teams,
  };
}

for (const format of [FOUR_TEAM, PAIRS_6, PAIRS_8, REGIO_4TEAM]) {
  const rules = format.substitutions;
  let normal = 0;
  let tactic = 0;
  let gain = 0;
  const started = performance.now();

  for (let index = 0; index < MATCHES; index++) {
    const setup = setupOf(format, index);
    const { heats, moves } = finishEventWithCoach(setup);
    assert.equal(heats.length, format.heats.length);
    if (index < 5) assert.deepEqual(finishEventWithCoach(setup).moves, moves, "deterministic");

    const rides = new Map<string, number>();
    const tactical = new Set<string>();
    for (const [i, heat] of heats.entries()) {
      const totals = eventTotals(setup, heats.slice(0, i));
      assert.equal(new Set(heat.riders.map((r) => r.riderId)).size, 4, "four riders");
      for (const r of heat.riders) {
        rides.set(r.riderId, (rides.get(r.riderId) ?? 0) + 1);
        const slot = setup.teams[r.team]!.findIndex((x) => x.id === r.riderId) + 1;
        if (r.substitution === "normal") assert.equal(slot, eventReserveSlot(format));
        if (r.substitution === "tactic") {
          assert.ok(rules.tactical, `${format.id} has no tactic`);
          assert.ok(heat.number >= rules.tactical.fromHeat, "tactic too early");
          assert.ok(Math.max(...totals) - totals[r.team]! >= rules.tactical.trailingBy, "deficit");
          assert.ok(!tactical.has(r.riderId), "tactical twice");
          tactical.add(r.riderId);
        }
      }
    }
    for (const squad of setup.teams) {
      squad.forEach((rider, i) => {
        const limit =
          i + 1 === eventReserveSlot(format)
            ? rules.reserveMaxHeats
            : tactical.has(rider.id)
              ? rules.maxHeatsPerRiderWithTactical
              : rules.maxHeatsPerRider;
        assert.ok((rides.get(rider.id) ?? 0) <= limit, `${format.id}: ride limit ${rider.id}`);
      });
    }

    normal += moves.filter((m) => m.kind === "normal").length;
    tactic += moves.filter((m) => m.kind === "tactic").length;

    // Team 0 with a coach against nobody having one: the same match and luck.
    const alone = finishEventWithCoach(setup, [], undefined, [0]).heats;
    gain += eventTotals(setup, alone)[0]! - eventTotals(setup, finishEvent(setup))[0]!;
  }

  const perTeam = (n: number) => (n / MATCHES / format.teams).toFixed(2);
  console.log(
    `${format.id}: normal ${perTeam(normal)}, tactic ${perTeam(tactic)} per team, ` +
      `coach gain ${(gain / MATCHES).toFixed(2)} pts, ` +
      `${Math.round((performance.now() - started) / MATCHES)} ms per match (with checks)`,
  );
}
console.log("check-event-coach: OK");
