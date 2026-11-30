import assert from "node:assert/strict";

import { CLUBS, REGIO_DEFINITION, REGIO_GROUPS } from "../sports/speedway/data/season";
import { assertRegioDefinition } from "../sports/speedway/sim/regio/definition";
import { buildRegioGroups, numberClubs } from "../sports/speedway/sim/regio/groups";

const size = REGIO_DEFINITION.groupSize;
const regionOf = new Map(CLUBS.map((club) => [club.id, club.regionId]));

// 1. 8 groups, numbered 1-8, each with 6 clubs of one region, matching the definition.
assert.equal(REGIO_GROUPS.length, 8);
REGIO_GROUPS.forEach((group, i) => {
  assert.equal(group.number, i + 1);
  assert.equal(group.clubIds.length, size);
  assert.equal(new Set(group.clubIds).size, size, `group ${group.number}: club numbers are unique`);
  for (const clubId of group.clubIds) {
    assert.equal(regionOf.get(clubId), group.regionId, `${clubId} is not from ${group.regionId}`);
  }
  assert.equal(group.regionId, REGIO_DEFINITION.groups[i]!.regionId);
});

// 2. Every club exactly once.
const all = REGIO_GROUPS.flatMap((group) => group.clubIds);
assert.equal(all.length, CLUBS.length);
assert.deepEqual([...new Set(all)].sort(), CLUBS.map((club) => club.id).sort());

// 3. Deterministic: same input, same groups; and independent of the order of the clubs.
assert.deepEqual(buildRegioGroups(CLUBS, REGIO_DEFINITION), REGIO_GROUPS);
assert.deepEqual(buildRegioGroups([...CLUBS].reverse(), REGIO_DEFINITION), REGIO_GROUPS);

// 4. A different seed draws other numbers (at least one group differs).
const other = buildRegioGroups(CLUBS, {
  ...REGIO_DEFINITION,
  numbering: { ...REGIO_DEFINITION.numbering, seed: "another-seed" },
});
assert.notDeepEqual(other, REGIO_GROUPS);
assert.deepEqual(
  numberClubs(["b", "a", "c"], "x"),
  numberClubs(["c", "b", "a"], "x"),
  "numbering does not depend on the input order",
);

// 5. Manual order wins over the draw.
const manual = [...REGIO_GROUPS[0]!.clubIds].reverse();
const withManual = buildRegioGroups(CLUBS, {
  ...REGIO_DEFINITION,
  groups: REGIO_DEFINITION.groups.map((g, i) => (i === 0 ? { ...g, clubOrder: manual } : g)),
});
assert.deepEqual(withManual[0]!.clubIds, manual);

// 6. The definition check rejects a broken schedule (club 1 hosts twice).
assert.throws(
  () =>
    assertRegioDefinition(
      {
        ...REGIO_DEFINITION,
        rounds: REGIO_DEFINITION.rounds.map((r, i) =>
          i === 1 ? { ...r, host: 1, guests: [2, 5, 6] } : r,
        ),
      },
      CLUBS,
    ),
  /hosts/,
);

console.log("regio groups OK");
