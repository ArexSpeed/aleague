import assert from "node:assert/strict";

import { RIDERS } from "../sports/speedway/data/season";
import { NATION_EVENT_FIXTURES } from "../sports/speedway/data/season";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import { autoPickSquad, eligibleRiders, squadKindOf } from "../sports/speedway/sim/national-squad";
import { changeEventRider } from "../sports/speedway/sim/team-event/lineup";
import {
  knownNations,
  newStoredTeamEvent,
  TEAM_EVENT_FIXTURE_BY_ID,
} from "../sports/speedway/sim/team-event/setup";
import { buildEventMatchView } from "../sports/speedway/sim/team-event/view";

/** Lineup before heat 1 (sim/team-event/lineup.ts) and the squads in the page data. Pure: no database. */

const start = (id: string) => {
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
  return { fixture, stored, kind };
};

for (const id of ["nation-fours-semi-1", "nation-pairs-final"]) {
  const { fixture, stored, kind } = start(id);
  const code = stored.nations[0]!;
  const size = stored.squads[0]!.length;
  const [a, b] = stored.squads[0]!;
  const outsider = eligibleRiders(code, kind).find((r) => !stored.squads[0]!.includes(r.id))!;
  assert.ok(outsider, `${id}: the nation has a rider outside the squad`);
  const change = (over: Partial<Parameters<typeof changeEventRider>[0]>) =>
    changeEventRider({ fixture, stored, team: 0, slot: 1, riderId: a!, ...over });

  // The same rider on his own seat: nothing changes.
  const same = change({});
  assert.ok(same.ok && JSON.stringify(same.squads) === JSON.stringify(stored.squads));

  // A rider from the squad swaps numbers.
  const swap = change({ riderId: b! });
  assert.ok(swap.ok);
  if (swap.ok) {
    assert.equal(swap.squads[0]![0], b);
    assert.equal(swap.squads[0]![1], a);
    assert.deepEqual(swap.squads.slice(1), stored.squads.slice(1), "other teams untouched");
  }

  // A rider from outside takes the seat, the old one leaves.
  const replace = change({ slot: size, riderId: outsider.id });
  assert.ok(replace.ok);
  if (replace.ok) {
    assert.equal(replace.squads[0]![size - 1], outsider.id);
    assert.equal(new Set(replace.squads[0]).size, size, "no duplicates");
    assert.ok(!replace.squads[0]!.includes(stored.squads[0]![size - 1]!));
  }
  assert.deepEqual(stored.squads[0]!.length, size, "input is not mutated");

  // Readable errors.
  const foreign = RIDERS.find((r) => r.nation !== code)!;
  const fail = (over: Partial<Parameters<typeof changeEventRider>[0]>, text: RegExp) => {
    const result = change(over);
    assert.ok(!result.ok && text.test(result.error), `${id}: ${JSON.stringify(result)}`);
  };
  fail({ riderId: foreign.id }, /not from/);
  fail({ riderId: "nobody" }, /Unknown rider/);
  fail({ slot: 0 }, /seats/);
  fail({ slot: size + 1 }, /seats/);
  fail({ team: 99 }, /Unknown team/);

  // Locked after heat 1.
  const started = { ...stored, heats: [{} as (typeof stored.heats)[number]] };
  const locked = changeEventRider({ fixture, stored: started, team: 0, slot: 1, riderId: b! });
  assert.ok(!locked.ok && /locked/.test(locked.error));
}

// Juniors only in the junior competitions.
{
  const { fixture, stored } = start("nation-junior-pairs-final");
  const code = stored.nations[0]!;
  const old = RIDERS.find((r) => r.nation === code && r.age > JUNIOR_MAX_AGE);
  assert.ok(old, "the nation has a rider older than a junior");
  const result = changeEventRider({ fixture, stored, team: 0, slot: 1, riderId: old.id });
  assert.ok(!result.ok && /juniors/.test(result.error));
}

// Page data: squads with numbers, the reserve and the candidates.
for (const fixture of NATION_EVENT_FIXTURES) {
  const nations = knownNations(fixture);
  if (!nations) continue;
  const { stored, kind } = start(fixture.id);
  const view = buildEventMatchView(fixture, stored, NATION_EVENT_FIXTURES);
  assert.equal(view.squads!.length, stored.nations.length);
  for (const squad of view.squads!) {
    assert.equal(squad.riders.filter((r) => r.reserve).length, 1);
    assert.ok(squad.riders.at(-1)!.reserve);
    assert.equal(new Set(squad.riders.map((r) => r.number)).size, squad.riders.length);
    const ids = new Set(squad.candidates.map((c) => c.id));
    assert.ok(
      squad.riders.every((r) => ids.has(r.riderId)),
      "the squad is among the candidates",
    );
    if (kind === "junior") assert.ok(squad.candidates.every((c) => c.age <= JUNIOR_MAX_AGE));
  }
}

console.log("check-event-lineup: OK");
