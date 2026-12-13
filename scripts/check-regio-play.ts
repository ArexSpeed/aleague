import assert from "node:assert/strict";

import { CLUB_BY_REF, REGIO_FIXTURES, RIDERS } from "../sports/speedway/data/season";
import { finishEvent } from "../sports/speedway/engine/v1/event";
import { toRegioResult } from "../sports/speedway/sim/regio/results";
import { newStoredRegioMatch, regioEventFixture } from "../sports/speedway/sim/regio/setup";
import { regioParticipants } from "../sports/speedway/sim/regio/state";
import { eventSetupOf } from "../sports/speedway/sim/team-event/setup";

/** A whole Regio season without the database: squads, 48 group matches and 8 finals. */

const RIDER = new Map(RIDERS.map((r) => [r.id, r]));
const results: NonNullable<ReturnType<typeof toRegioResult>>[] = [];

// Group rounds first: the finals need the tables.
const ordered = [...REGIO_FIXTURES].sort(
  (a, b) => Number(a.round === "final") - Number(b.round === "final"),
);
for (const fixture of ordered) {
  const clubIds = regioParticipants(fixture, results);
  assert.ok(clubIds, `${fixture.id}: no participants`);

  const stored = newStoredRegioMatch({ fixture, attempt: 0, luck: 1, clubIds });
  stored.squads.forEach((squad, team) => {
    assert.equal(new Set(squad).size, 5, `${fixture.id}: squad of 5`);
    for (const id of squad) {
      assert.equal(CLUB_BY_REF.get(RIDER.get(id)!.clubId)?.id, clubIds[team]);
    }
    assert.ok(
      squad.slice(0, 4).some((id) => RIDER.get(id)!.age <= 21),
      `${fixture.id}: junior`,
    );
    assert.ok(RIDER.get(squad[4]!)!.age <= 21, `${fixture.id}: junior reserve`);
  });

  stored.heats = finishEvent(eventSetupOf(stored, regioEventFixture(fixture, clubIds)));
  results.push(toRegioResult(fixture, stored, 18)!);
}

assert.equal(results.length, 56);
console.log("Regio season OK (48 group matches, 8 finals)");
