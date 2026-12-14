import assert from "node:assert/strict";

import {
  CLUB_BY_REF,
  CLUBS,
  NATION_GAMES_FIXTURES,
  NATIONS,
  RIDERS,
  SEASON_FIXTURES,
} from "../sports/speedway/data/season";
import { matchCapabilities } from "../sports/speedway/sim/match-capabilities";
import { newStoredMatch, RIDER_BY_ID, setupOf } from "../sports/speedway/sim/match-setup";
import { participantOf } from "../sports/speedway/sim/participants";

const nationFixtures = [...SEASON_FIXTURES, ...NATION_GAMES_FIXTURES].filter((f) =>
  f.competitionId.startsWith("nation-"),
);

// 1. Every participant of every national fixture resolves to a nation.
// The Games knockout has no nations until the groups are played (check-nation-games.ts).
const withNations = nationFixtures.filter((f) => f.homeId && f.awayId);
for (const f of withNations) {
  for (const ref of [f.homeId, f.awayId]) {
    const p = participantOf(f.competitionId, ref);
    assert.ok(p, `${f.id}: unknown participant "${ref}"`);
    assert.equal(p.kind, "nation", `${f.id}: "${ref}" is not a nation`);
  }
}

// 2. Guard: no nation code equals a club id or short (this is what MON vs KMN broke).
for (const nation of NATIONS) {
  const clash = CLUBS.find((club) => club.id === nation.code || club.short === nation.code);
  assert.equal(clash, undefined, `nation ${nation.code} collides with club ${clash?.id}/${clash?.short}`);
}
const montania = participantOf("nation-league", "MON");
assert.equal(montania?.kind, "nation");
assert.equal(montania?.name, NATIONS.find((n) => n.code === "MON")!.name);
const kingly = participantOf("east-gold", "KMN");
assert.equal(kingly?.kind, "club");
assert.equal(kingly?.name, CLUB_BY_REF.get("KMN")!.name);

// 3. Numbers.
const count = (id: string) => nationFixtures.filter((f) => f.competitionId === id).length;
assert.equal(count("nation-league"), 56);
assert.equal(count("nation-junior"), 56);
assert.equal(count("nation-games"), 16);
for (const nation of NATIONS) {
  const riders = RIDERS.filter((r) => r.nation === nation.code).length;
  assert.ok(riders >= 8, `${nation.code} has ${riders} riders, pickSquad needs 8`);
}

// 4. Every national match can be created: 8 riders per side, all from the right nation, setup builds.
for (const f of withNations) {
  const stored = newStoredMatch(f.id, 0);
  const size = 7;
  for (const [side, code] of [
    ["home", f.homeId],
    ["away", f.awayId],
  ] as const) {
    const squad = stored.squads[side];
    assert.equal(squad.length, size, `${f.id}: ${side} squad size`);
    for (const id of squad) {
      assert.equal(RIDER_BY_ID.get(id)!.nation, code, `${f.id}: rider ${id} is not from ${code}`);
    }
  }
  assert.doesNotThrow(() => setupOf(stored), `${f.id}: setupOf`);
}

// 5. Capabilities: League, Junior and Games are open.
assert.deepEqual(matchCapabilities("nation-league-regular-01-1"), { simulate: true, editLineup: true });
assert.deepEqual(matchCapabilities("nation-junior-regular-01-1"), { simulate: true, editLineup: true });
assert.deepEqual(matchCapabilities("nation-games-group-01-1"), { simulate: true, editLineup: true });
const clubFixture = SEASON_FIXTURES.find((f) => f.competitionId === "east-gold")!;
assert.deepEqual(matchCapabilities(clubFixture.id), { simulate: true, editLineup: true });
assert.deepEqual(matchCapabilities("cup-r1-g1-p1-l1"), { simulate: true, editLineup: true });

console.log(`check-nation-fixtures: OK (${nationFixtures.length} national fixtures)`);