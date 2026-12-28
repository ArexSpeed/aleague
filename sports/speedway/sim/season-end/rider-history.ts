import { grandPrixDefinitionSchema } from "../../types/grand-prix";
import {
  individualDefinitionSchema,
  storedTournamentSchema,
  type StoredTournament,
} from "../../types/individual";
import type { RiderSeasonFile } from "../../types/rider-profile";
import { storedTeamEventSchema, type StoredTeamEvent } from "../../types/team-event";
import { buildRiderNumbers } from "../rider-profile/build";
import type { StoredMatch } from "../results-store";
import type { HistoryInput } from "./input";

/** Numbers of every rider of a finished season for the rider panel. Pure. */
export function buildRiderHistory(
  input: HistoryInput,
  leagues: { leagues: object },
  competitions: { competitions: object },
): RiderSeasonFile {
  const { seasonId, archive, rows } = input;
  type Side = { id: string; homeId: string; awayId: string };
  type Matches = { fixtures?: Side[]; rounds?: { pairs: { legs?: Side[] }[] }[] };

  /** Clubs / nations of the matches that do not keep them in their own record. */
  const sides = new Map<string, { homeId: string; awayId: string }>();
  for (const f of [...input.files.fixtures, ...input.files.nationGames] as Side[]) {
    if (f.homeId && f.awayId) sides.set(f.id, f);
  }
  for (const league of Object.values(leagues.leagues) as Matches[]) {
    for (const f of league.fixtures ?? []) sides.set(f.id, f);
  }
  for (const competition of Object.values(competitions.competitions) as Matches[]) {
    for (const f of competition.fixtures ?? []) sides.set(f.id, f);
    for (const round of competition.rounds ?? []) {
      for (const pair of round.pairs) for (const leg of pair.legs ?? []) sides.set(leg.id, leg);
    }
  }

  const matches: Record<string, StoredMatch> = {};
  const events: [string, StoredTeamEvent][] = [];
  const tournaments: [string, StoredTournament][] = [];

  for (const row of rows) {
    const id = row.fixture_id;
    if (!row.data || id.startsWith("squad-") || id.startsWith("roster-")) continue;
    if (id.startsWith("event-")) {
      events.push([id.slice("event-".length), storedTeamEventSchema.parse(row.data)]);
    } else if (id.startsWith("individual-")) {
      // Cycle and field records are lists of riders, not tournaments.
      const parsed = storedTournamentSchema.safeParse(row.data);
      if (parsed.success) tournaments.push([id, parsed.data]);
    } else {
      matches[id] = row.data as StoredMatch;
    }
  }

  const unknown: string[] = [];
  const build = buildRiderNumbers({
    matches,
    sidesOf: (id, match) => {
      const found =
        match.homeId && match.awayId
          ? { homeId: match.homeId, awayId: match.awayId }
          : sides.get(id);
      if (!found) unknown.push(id);
      return found ?? null;
    },
    events,
    tournaments,
    individual: individualDefinitionSchema.parse(input.files.individual),
    grandPrix: grandPrixDefinitionSchema.parse(input.files.grandPrix),
  });
  if (unknown.length) throw new Error(`No clubs for: ${unknown.slice(0, 10).join(", ")}`);

  const riders: RiderSeasonFile["riders"] = Object.fromEntries(
    [...build.riders].map(([id, numbers]) => [id, { ...numbers, medals: [] }]),
  );
  for (const medal of archive.medals) {
    for (const riderId of medal.riderIds) {
      riders[riderId] ??= { stats: [], games: [], medals: [] };
      riders[riderId].medals.push({ competitionId: medal.competitionId, place: medal.place });
    }
  }

  const file: RiderSeasonFile = { seasonId, matches: build.matches, riders };

  return file;
}
