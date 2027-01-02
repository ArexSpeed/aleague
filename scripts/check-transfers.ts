import assert from "node:assert/strict";

import { diffTransfers, planTransfer, squadGaps } from "../sports/speedway/sim/transfers/rules";

const move = { from: "A", to: "B" };
assert.equal(planTransfer(null, move), "insert");
assert.equal(planTransfer(move, { from: "B", to: "A" }), "cancel");
assert.equal(planTransfer(move, { from: "B", to: "C" }), "refuse");

const ages = (seniors: number, juniors: number) => [
  ...Array<number>(seniors).fill(25),
  ...Array<number>(juniors).fill(19),
];
assert.deepEqual(squadGaps(ages(6, 4), 21), { juniors: 4, missingJuniors: 0, missingRiders: 0 });
// A missing junior also fills the tenth place.
assert.deepEqual(squadGaps(ages(6, 3), 21), { juniors: 3, missingJuniors: 1, missingRiders: 0 });
assert.deepEqual(squadGaps(ages(5, 3), 21), { juniors: 3, missingJuniors: 1, missingRiders: 1 });
assert.deepEqual(squadGaps(ages(8, 2), 21), { juniors: 2, missingJuniors: 2, missingRiders: 0 });

const clubId = (ref: string) => (ref === "AAA" ? "A" : ref);
assert.deepEqual(
  diffTransfers(
    [
      { id: "1", clubId: "AAA" },
      { id: "2", clubId: "B" },
    ],
    [
      { id: "1", clubId: "A" },
      { id: "2", clubId: "" },
      { id: "new", clubId: "B" },
    ],
    clubId,
  ),
  [{ riderId: "2", from: "B", to: "" }],
);

console.log("Transfers: OK");
