import { LEAGUE_FINAL_FIXTURES } from "@/sports/speedway/data/season";

import {
  canRewind as canRewindCup,
  resolveFixture as resolveCupFixture,
  type ResolvedFixture,
} from "./cup/resolve-fixture";
import { resolveLeagueStages } from "./league/resolve";
import { FIXTURE_BY_ID } from "./match-setup";
import { isNationGamesKnockout, NATION_GAMES_TAG, resolveNationGames } from "./nation-games";
import { readSummariesByPrefix } from "./results-store";
import { parseSuperCupFixtureId } from "./supercup/fixtures";
import { canRewindSuperCup, resolveSuperCupFixture } from "./supercup/runtime";
import { seasonSet } from "@/sports/speedway/data/current-season";

const FINAL_IDS = seasonSet(() => LEAGUE_FINAL_FIXTURES.map((f) => f.id));

const readNationGames = () => readSummariesByPrefix([`${NATION_GAMES_TAG}-`]);

/** Who plays a fixture: league final stages and Nation Games from the results, the cup from its draw. */
export async function resolveFixture(fixtureId: string): Promise<ResolvedFixture> {
  if (parseSuperCupFixtureId(fixtureId)) return resolveSuperCupFixture(fixtureId);
  if (isNationGamesKnockout(fixtureId)) {
    const clubs = resolveNationGames(await readNationGames()).participants.get(fixtureId);
    return clubs
      ? { ok: true, ...clubs }
      : { ok: false, error: "The previous stage is not finished yet" };
  }
  if (!FINAL_IDS.has(fixtureId)) return resolveCupFixture(fixtureId);

  const league = FIXTURE_BY_ID.get(fixtureId)!.competitionId;
  const matches = await readSummariesByPrefix([`${league}-`]);
  const clubs = resolveLeagueStages(matches).participants.get(fixtureId);
  return clubs
    ? { ok: true, ...clubs }
    : { ok: false, error: "The regular season is not finished yet" };
}

/** A result cannot be taken back once something that depends on it exists. */
export async function canRewind(
  fixtureId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (parseSuperCupFixtureId(fixtureId)) return canRewindSuperCup(fixtureId);
  const fixture = FIXTURE_BY_ID.get(fixtureId);
  if (fixture?.competitionId === NATION_GAMES_TAG) return canRewindNationGames(fixtureId);
  const hasFinal = LEAGUE_FINAL_FIXTURES.some((f) => f.competitionId === fixture?.competitionId);
  if (!fixture || !hasFinal || FINAL_IDS.has(fixtureId)) return canRewindCup(fixtureId);

  const [saved] = Object.keys(await readSummariesByPrefix([`${fixture.competitionId}-final-`]));
  return saved
    ? { ok: false, error: `Cannot take this back: reset the final stage match ${saved} first` }
    : canRewindCup(fixtureId);
}

/** A group result cannot change once the knockout started; a semi-final once a final started. */
async function canRewindNationGames(
  fixtureId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const later = fixtureId.includes("-group-")
    ? ["semi-1", "semi-2", "third", "final"]
    : fixtureId.includes("-semi-")
      ? ["third", "final"]
      : [];
  const saved = await readNationGames();
  const blocking = later.map((key) => `${NATION_GAMES_TAG}-${key}`).find((id) => saved[id]);
  return blocking
    ? { ok: false, error: `Cannot take this back: reset ${blocking} first` }
    : { ok: true };
}
