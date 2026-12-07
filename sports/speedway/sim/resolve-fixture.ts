import { LEAGUE_FINAL_FIXTURES } from "@/sports/speedway/data/season";

import {
  canRewind as canRewindCup,
  resolveFixture as resolveCupFixture,
  type ResolvedFixture,
} from "./cup/resolve-fixture";
import { resolveLeagueStages } from "./league/resolve";
import { FIXTURE_BY_ID } from "./match-setup";
import { readMatchesByPrefix } from "./results-store";

const FINAL_IDS = new Set(LEAGUE_FINAL_FIXTURES.map((f) => f.id));

/** Who plays a fixture: league final stages from the tables, everything else as before. */
export async function resolveFixture(fixtureId: string): Promise<ResolvedFixture> {
  if (!FINAL_IDS.has(fixtureId)) return resolveCupFixture(fixtureId);

  const league = FIXTURE_BY_ID.get(fixtureId)!.competitionId;
  const matches = await readMatchesByPrefix([`${league}-`]);
  const clubs = resolveLeagueStages(matches).participants.get(fixtureId);
  return clubs
    ? { ok: true, ...clubs }
    : { ok: false, error: "The regular season is not finished yet" };
}

/** A result cannot be taken back once something that depends on it exists. */
export async function canRewind(
  fixtureId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const fixture = FIXTURE_BY_ID.get(fixtureId);
  const hasFinal = LEAGUE_FINAL_FIXTURES.some((f) => f.competitionId === fixture?.competitionId);
  if (!fixture || !hasFinal || FINAL_IDS.has(fixtureId)) return canRewindCup(fixtureId);

  const [saved] = Object.keys(await readMatchesByPrefix([`${fixture.competitionId}-final-`]));
  return saved
    ? { ok: false, error: `Cannot take this back: reset the final stage match ${saved} first` }
    : canRewindCup(fixtureId);
}
