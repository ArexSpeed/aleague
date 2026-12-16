import assert from "node:assert/strict";

import { NATIONS, RIDERS, SEASON_FIXTURES } from "../sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "../sports/speedway/data/seasons";
import { overall } from "../sports/speedway/engine/v1";
import { JUNIOR_MAX_AGE } from "../sports/speedway/engine/v1/squad";
import { newStoredMatch } from "../sports/speedway/sim/match-setup";
import {
  autoPickSquad,
  eligibleRiders,
  NATIONAL_SQUAD_SIZE,
  resolveSquad,
  squadKindOf,
  squadRecordId,
  validateNationalSquad,
  type SquadKind,
} from "../sports/speedway/sim/national-squad";

/** National squad rules (sim/national-squad.ts) against the season data. Pure: no api/*, no stored matches. */

const KINDS: SquadKind[] = ["open", "junior"];
const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));
const rider = (id: string) => RIDER_BY_ID.get(id)!;

assert.equal(NATIONS.length, 8, "expected 8 nations");
assert.equal(squadKindOf("nation-junior"), "junior");
for (const tag of ["nation-league", "nation-games", "nation-fours", "nation-pairs"]) {
  assert.equal(squadKindOf(tag), "open", `${tag} should use the open squad`);
}

const rows: Record<string, number | string>[] = [];

for (const nation of NATIONS) {
  const code = nation.code;
  const row: Record<string, number | string> = { nation: code };
  const foreign = RIDERS.find((r) => r.nation !== code)!;
  const senior = eligibleRiders(code, "open").find((r) => r.age > JUNIOR_MAX_AGE)!;

  for (const kind of KINDS) {
    const label = `${code} ${kind}`;
    const pool = eligibleRiders(code, kind);
    assert.ok(pool.length >= NATIONAL_SQUAD_SIZE, `${label}: only ${pool.length} eligible riders`);
    assert.ok(pool.every((r) => r.nation === code), `${label}: foreign rider in the pool`);
    if (kind === "junior") {
      assert.ok(pool.every((r) => r.age <= JUNIOR_MAX_AGE), `${label}: senior in the pool`);
    }

    const pick = autoPickSquad(code, kind);
    assert.equal(pick.length, NATIONAL_SQUAD_SIZE, `${label}: auto-pick size`);
    assert.deepEqual(validateNationalSquad(code, kind, pick), { ok: true }, `${label}: auto-pick invalid`);
    assert.deepEqual(autoPickSquad(code, kind), pick, `${label}: auto-pick not deterministic`);

    for (let i = 1; i < pick.length; i++) {
      const a = rider(pick[i - 1]!);
      const b = rider(pick[i]!);
      assert.ok(
        overall(a) > overall(b) || (overall(a) === overall(b) && a.id < b.id),
        `${label}: not in descending overall order at ${i}`,
      );
    }
    // Nobody left out is better than the weakest picked rider.
    const weakest = overall(rider(pick[pick.length - 1]!));
    for (const r of pool.filter((r) => !pick.includes(r.id))) {
      assert.ok(overall(r) <= weakest, `${label}: ${r.id} is better than the weakest pick`);
    }
    if (kind === "junior") {
      assert.ok(pick.every((id) => rider(id).age <= JUNIOR_MAX_AGE), `${label}: senior in the junior pick`);
    }

    const rejects = (ids: string[], error: string, what: string) =>
      assert.deepEqual(validateNationalSquad(code, kind, ids), { ok: false, error }, `${label}: ${what}`);

    rejects(pick.slice(0, 9), "A squad needs exactly 10 riders", "9 riders");
    rejects([...pick, pool.find((r) => !pick.includes(r.id))!.id], "A squad needs exactly 10 riders", "11 riders");
    rejects([], "A squad needs exactly 10 riders", "empty squad");
    rejects([...pick.slice(0, 9), pick[0]!], "A rider can be in the squad only once", "duplicate");
    rejects([...pick.slice(0, 9), foreign.id], "Rider is not from this nation", "foreign rider");
    rejects([...pick.slice(0, 9), "no-such-rider"], "Rider is not from this nation", "unknown rider");
  }

  // A senior is fine in the open squad and rejected in the junior one.
  const juniors = eligibleRiders(code, "junior").slice(0, NATIONAL_SQUAD_SIZE - 1).map((r) => r.id);
  assert.deepEqual(
    validateNationalSquad(code, "junior", [...juniors, senior.id]),
    { ok: false, error: `Only juniors (${JUNIOR_MAX_AGE} or younger) can join the junior squad` },
    `${code}: senior in the junior squad`,
  );
  assert.deepEqual(validateNationalSquad(code, "open", [...juniors, senior.id]), { ok: true }, `${code}: senior in open`);

  // The same rider can be in both squads: the junior squad is also a valid open squad.
  const juniorPick = autoPickSquad(code, "junior");
  assert.deepEqual(validateNationalSquad(code, "open", juniorPick), { ok: true }, `${code}: junior squad as open`);
  const shared = juniorPick.filter((id) => autoPickSquad(code, "open").includes(id));

  // resolveSquad: no saved squad -> automatic, a valid saved squad -> the saved one, an invalid one -> automatic.
  for (const kind of KINDS) {
    const label = `${code} ${kind}`;
    const auto = { riderIds: autoPickSquad(code, kind), auto: true };
    const saved = eligibleRiders(code, kind).slice(2, 2 + NATIONAL_SQUAD_SIZE).map((r) => r.id);
    assert.notDeepEqual(saved, auto.riderIds, `${label}: test squad should differ from the automatic one`);

    assert.deepEqual(resolveSquad(null, code, kind), auto, `${label}: no saved squad`);
    assert.deepEqual(resolveSquad(saved, code, kind), { riderIds: saved, auto: false }, `${label}: valid saved squad`);
    assert.deepEqual(resolveSquad([...saved.slice(0, 9), foreign.id], code, kind), auto, `${label}: saved foreign rider`);
    assert.deepEqual(resolveSquad(saved.slice(0, 9), code, kind), auto, `${label}: saved 9 riders`);
  }
  assert.deepEqual(
    resolveSquad([...juniors, senior.id], code, "junior"),
    { riderIds: autoPickSquad(code, "junior"), auto: true },
    `${code}: saved senior in the junior squad`,
  );

  row.eligibleOpen = eligibleRiders(code, "open").length;
  row.eligibleJunior = eligibleRiders(code, "junior").length;
  row.inBothAuto = shared.length;
  rows.push(row);
}

// Match squads (step 11): the 7 of a national match come from the national squad (junior one in Nation Junior).
for (const tag of ["nation-league", "nation-junior"]) {
  const kind = squadKindOf(tag);
  const fixture = SEASON_FIXTURES.find((f) => f.competitionId === tag)!;
  const sides = [
    ["home", fixture.homeId],
    ["away", fixture.awayId],
  ] as const;

  // Nobody saved a squad: the 7 come from the automatic 10.
  const auto = newStoredMatch(fixture.id, 0);
  // A saved squad (not the automatic one): the 7 come from it, not from the automatic 10.
  const custom = Object.fromEntries(
    sides.map(([, code]) => [code, eligibleRiders(code, kind).slice(2, 2 + NATIONAL_SQUAD_SIZE).map((r) => r.id)]),
  );
  const saved = newStoredMatch(fixture.id, 0, undefined, custom);

  for (const [side, code] of sides) {
    for (const [label, stored, pool] of [
      ["auto", auto, autoPickSquad(code, kind)],
      ["saved", saved, custom[code]!],
    ] as const) {
      const squad = stored.squads[side];
      assert.equal(squad.length, 7, `${fixture.id} ${label} ${side}: squad size`);
      assert.equal(new Set(squad).size, 7, `${fixture.id} ${label} ${side}: duplicate rider`);
      assert.ok(squad.every((id) => pool.includes(id)), `${fixture.id} ${label} ${side}: rider outside the national squad`);
      if (kind === "junior") {
        assert.ok(squad.every((id) => rider(id).age <= JUNIOR_MAX_AGE), `${fixture.id} ${label} ${side}: senior in Junior`);
      }
    }
  }
}

// Record ids: one per season, nation and kind, and never mistaken for a match or an individual record.
const ids = NATIONS.flatMap((nation) => KINDS.map((kind) => squadRecordId(CURRENT_SEASON_ID, nation.code, kind)));
assert.equal(new Set(ids).size, ids.length, "squad record ids are not unique");
assert.equal(squadRecordId("season-1", "ARK", "open"), "squad-season-1-ARK-open");
assert.ok(ids.every((id) => id.startsWith("squad-") && !id.startsWith("individual-")), "squad record id prefix");

console.table(rows);
console.log("check-national-squad: OK");
