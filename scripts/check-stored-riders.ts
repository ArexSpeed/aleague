import assert from "node:assert/strict";

import { NATIONS, RIDERS, RIDER_BY_ID } from "../sports/speedway/data/season";
import { applyStoredRiders } from "../sports/speedway/data/stored-riders";
import { toEngineRider } from "../sports/speedway/sim/match-setup";
import type { StoredRider } from "../sports/speedway/types/roster-edit";

const base = RIDERS[0]!;
const count = RIDERS.length;
const edit: StoredRider = {
  firstName: base.firstName,
  lastName: base.lastName,
  age: base.age,
  strength: 99,
  technique: base.technique,
  fighting: base.fighting,
  reflex: base.reflex,
  condition: base.condition,
  nation: base.nation ?? NATIONS[0]!.code,
  clubId: "",
  savedAt: new Date().toISOString(),
};

applyStoredRiders(new Map([[base.id, edit]]));
assert.equal(RIDER_BY_ID.get(base.id)!.strength, 99);
assert.equal(toEngineRider(RIDER_BY_ID.get(base.id)!).strength, 99);
assert.equal(RIDERS.find((r) => r.id === base.id)!.clubId, "");
assert.equal(RIDERS.length, count);

// A rider that is not in riders.json is added once, also when the same edit is applied again.
const fresh = new Map([["new-rider", { ...edit, firstName: "New" }]]);
applyStoredRiders(fresh);
applyStoredRiders(fresh);
assert.equal(RIDERS.length, count + 1);
assert.equal(RIDER_BY_ID.get("new-rider")!.firstName, "New");

console.log("stored riders: ok");
