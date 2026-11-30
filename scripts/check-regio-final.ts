import assert from "node:assert/strict";

import { regioFinalWinner, resolveRegioFinal } from "../sports/speedway/sim/regio/final";
import type { RegioMatchResult } from "../sports/speedway/sim/regio/match-result";
import type { RegioTableRow } from "../sports/speedway/sim/regio/table";

const table: RegioTableRow[] = ["c", "a", "f", "b", "d", "e"].map((clubId, i) => ({
  clubId,
  place: i + 1,
  games: 4,
  matchPoints: 10 - i,
  heatPoints: 50 - i,
}));

// 1. Pending until every group match is played.
const pending = resolveRegioFinal(table, 5, 6);
assert.equal(pending.status, "pending");

// 2. Resolved: the best 4 in table order, the first one hosts.
const resolved = resolveRegioFinal(table, 6, 6);
assert.deepEqual(resolved, { status: "resolved", participants: ["c", "a", "f", "b"] });

// 3. The winner of the group is the first club of the final classification; none before the final.
assert.equal(regioFinalWinner(undefined), null);
const final: RegioMatchResult = {
  fixtureId: "tournaments-regio-1-final",
  group: 1,
  round: "final",
  participants: ["c", "a", "f", "b"],
  heats: [
    {
      clubs: [
        { clubId: "c", points: 3, firstPlaces: 0 },
        { clubId: "a", points: 5, firstPlaces: 1 },
      ],
    },
    {
      clubs: [
        { clubId: "f", points: 2, firstPlaces: 0 },
        { clubId: "b", points: 1, firstPlaces: 0 },
      ],
    },
  ],
};
assert.equal(regioFinalWinner(final), "a");

console.log("regio final OK");
