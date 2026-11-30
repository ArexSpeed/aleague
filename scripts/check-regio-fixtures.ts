import assert from "node:assert/strict";

import { REGIO_DEFINITION, REGIO_FIXTURES, REGIO_GROUPS } from "../sports/speedway/data/season";
import { parseRegioFixtureId, regioFixtureId } from "../sports/speedway/sim/regio/fixtures";

// 1. 56 matches: 8 groups x (6 rounds + final); 48 group matches and 8 finals.
assert.equal(REGIO_FIXTURES.length, 56);
assert.equal(REGIO_FIXTURES.filter((f) => f.round !== "final").length, 48);
assert.equal(REGIO_FIXTURES.filter((f) => f.round === "final").length, 8);

// 2. Ids are unique, follow the spec and parse back.
assert.equal(new Set(REGIO_FIXTURES.map((f) => f.id)).size, 56);
for (const fixture of REGIO_FIXTURES) {
  assert.equal(fixture.competition, "tournaments-regio");
  assert.equal(fixture.id, regioFixtureId(fixture.group, fixture.round));
  assert.deepEqual(parseRegioFixtureId(fixture.id), { group: fixture.group, round: fixture.round });
}
assert.equal(REGIO_FIXTURES[0]!.id, "tournaments-regio-1-r1");
assert.equal(parseRegioFixtureId("tournaments-regio-3-5"), null);
assert.deepEqual(parseRegioFixtureId("tournaments-regio-3-final"), { group: 3, round: "final" });

// 3. Per group: every club hosts once, rides 4 matches, each pair of clubs meets 2 or 3 times.
for (const group of REGIO_GROUPS) {
  const matches = REGIO_FIXTURES.filter((f) => f.group === group.number && f.round !== "final");
  assert.equal(matches.length, 6);

  const hosts = matches.map((f) => f.participants[0]);
  assert.deepEqual([...hosts].sort(), [...group.clubIds].sort(), `group ${group.number}: hosts`);

  const played = new Map<string, number>();
  const meetings = new Map<string, number>();
  for (const { participants } of matches) {
    const clubs = participants as string[];
    assert.equal(new Set(clubs).size, 4);
    for (const club of clubs) {
      assert.ok(group.clubIds.includes(club), `${club} is not in group ${group.number}`);
      played.set(club, (played.get(club) ?? 0) + 1);
    }
    const sorted = [...clubs].sort();
    sorted.forEach((a, i) =>
      sorted
        .slice(i + 1)
        .forEach((b) => meetings.set(`${a}|${b}`, (meetings.get(`${a}|${b}`) ?? 0) + 1)),
    );
  }
  for (const club of group.clubIds) assert.equal(played.get(club), 4, `${club} rides 4 matches`);
  assert.equal(meetings.size, 15);
  for (const count of meetings.values()) assert.ok(count === 2 || count === 3);
}

// 4. The schedule comes from the definition: round 1 of group 1 = [host 1, guests 2, 3, 4].
const g1 = REGIO_GROUPS[0]!;
assert.deepEqual(REGIO_FIXTURES.find((f) => f.id === "tournaments-regio-1-r1")!.participants, [
  g1.clubIds[0],
  g1.clubIds[1],
  g1.clubIds[2],
  g1.clubIds[3],
]);
assert.equal(REGIO_DEFINITION.rounds.length, 6);

// 5. Finals are placeholders until the group table decides.
for (const fixture of REGIO_FIXTURES.filter((f) => f.round === "final")) {
  assert.deepEqual(fixture.participants, [null, null, null, null]);
}

console.log("regio fixtures OK");
