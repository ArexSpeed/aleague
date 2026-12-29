import { z } from "zod";

import { SEASON_FILES, type SeasonId } from "@/sports/speedway/data/seasons";
import { clubSchema, nationSchema, riderSchema } from "@/sports/speedway/data/schema";
import { surfaceOf } from "@/sports/speedway/engine/v1";
import { generateTeamEventFixtures } from "@/sports/speedway/sim/team-event/fixtures";
import { teamEventTagOf } from "@/sports/speedway/sim/team-event/ids";
import { eventRecordId } from "@/sports/speedway/sim/team-event/setup";
import { parseHistoryMatchId, seasonIdOf } from "@/sports/speedway/sim/history-match-id";
import { parseRegioFixtureId } from "@/sports/speedway/sim/regio/fixtures";
import { getRow } from "@/sports/speedway/sim/results-store";
import { parseTournamentFixtureId } from "@/sports/speedway/sim/tournament/ids";
import {
  buildMatchView,
  eventTitle,
  type EventMatchView,
  type MatchViewContext,
} from "@/sports/speedway/sim/team-event/view";
import { regioDefinitionSchema } from "@/sports/speedway/types/regio";
import { nationEventsSchema, storedTeamEventSchema } from "@/sports/speedway/types/team-event";
import { tournamentDefSchema } from "@/sports/speedway/types/tournaments";
import { getSeasonRiders } from "./history-store";

/**
 * A multi-club match of a finished season (Pairs, Fours, Regio), opened from the History tab
 * (id `s1-tournaments-pairs-r1-1`, see sim/history-match-id.ts). It is only read: the saved match
 * comes from the database row of that season, clubs and riders from that season's files. Same
 * shape as getEventMatch, so the match page shows it unchanged.
 *
 * The saved match does not keep its host, so the host and the track show "–".
 */

type World = {
  clubs: Map<string, z.infer<typeof clubSchema>>;
  riders: Map<string, z.infer<typeof riderSchema>>;
  nations: Map<string, z.infer<typeof nationSchema>>;
};

const worlds = new WeakMap<object, World>();

async function worldOf(seasonId: SeasonId): Promise<World> {
  const files = SEASON_FILES[seasonId];
  // Keyed by the list of riders: it is new after the season was closed again.
  const raw = await getSeasonRiders(seasonId, z.array(riderSchema).parse(files.riders));
  const cached = worlds.get(raw);
  if (cached) return cached;
  const clubs = z.array(clubSchema).parse(files.clubs);
  const world: World = {
    // Riders and saved matches refer to a club by id or by short code.
    clubs: new Map(
      clubs.flatMap((club): [string, (typeof clubs)[number]][] => [
        [club.id, club],
        [club.short, club],
      ]),
    ),
    nations: new Map(
      z
        .array(nationSchema)
        .parse(files.nations)
        .map((nation) => [nation.code, nation]),
    ),
    riders: new Map(raw.map((rider) => [rider.id, rider])),
  };
  worlds.set(raw, world);
  return world;
}

const NO_HOST = { code: "", name: "–" };
const NO_TRACK = { name: "–", trackLength: 0, surface: surfaceOf("Medium") };

function commonContext(world: World, historyId: string) {
  return {
    teamOf: (ref: string) => {
      const club = world.clubs.get(ref);
      return { code: club?.short ?? ref, name: club?.name ?? ref, color: club?.color ?? "#64748b" };
    },
    // Nobody changes a lineup in History.
    candidatesOf: () => [],
    waitingFor: [],
    riderOf: (id: string) => world.riders.get(id),
    fixtureId: historyId,
  };
}

/** Full match of a finished season by its history id (`s1-tournaments-fours-r1-3`); null when it does not exist. */
export async function getHistoryEventMatch(historyId: string): Promise<EventMatchView | null> {
  const ref = parseHistoryMatchId(historyId);
  if (!ref) return null;
  const tournament = parseTournamentFixtureId(ref.fixtureId);
  const regio = parseRegioFixtureId(ref.fixtureId);
  const nationTag = teamEventTagOf(ref.fixtureId);
  if (!tournament && !regio && !nationTag) return null;

  const seasonId = seasonIdOf(ref.season) as SeasonId;
  if (!(seasonId in SEASON_FILES)) return null;
  const files = SEASON_FILES[seasonId];
  const world = await worldOf(seasonId);

  const row = await getRow(eventRecordId(ref.fixtureId), seasonId);
  const stored = storedTeamEventSchema.safeParse(row.data);
  if (!stored.success) return null;

  let context: MatchViewContext;
  if (nationTag) {
    // Nation 4Teams / Pairs: the host and its track are in the season's definition of the competition.
    const fixtures = generateTeamEventFixtures(
      nationEventsSchema.parse(files.nationEvents).competitions,
    );
    const fixture = fixtures.find((item) => item.id === ref.fixtureId);
    const host = fixture && world.nations.get(fixture.host);
    if (!fixture || !host) return null;
    context = {
      fixture: { ...fixture, id: historyId },
      head: {
        tag: nationTag,
        competition: nationTag.endsWith("fours") ? "fours" : "pairs",
        category: fixture.juniors === "only" ? "junior" : "senior",
        title: eventTitle(nationTag),
        label: fixture.label,
        host: { code: host.code, name: host.name },
        track: {
          name: host.stadiumName ?? `${host.name} National Stadium`,
          trackLength: host.trackLength ?? 310,
          surface: surfaceOf(host.surface ?? "Medium"),
        },
        advancing: fixture.matchFormat === "four-team" && fixture.stage !== "final" ? 2 : 0,
      },
      teamOf: (code: string) => {
        const nation = world.nations.get(code);
        return { code, name: nation?.name ?? code, color: nation?.color ?? "#64748b" };
      },
      candidatesOf: () => [],
      waitingFor: [],
      riderOf: (id: string) => world.riders.get(id),
    };
  } else if (tournament) {
    const def = z
      .array(tournamentDefSchema)
      .parse(files.tournaments)
      .find((item) => item.id === `tournaments-${tournament.competition}`);
    const round = def?.rounds.find((item) => item.id === tournament.round);
    if (!def?.matchFormat || !round) return null;
    const isFinal = round.groupCount === 1;
    const common = commonContext(world, historyId);

    context = {
      fixture: {
        id: historyId,
        competitionId: def.competition,
        matchFormat: def.matchFormat,
        host: "",
      },
      head: {
        tag: `tournaments-${tournament.competition}`,
        competition: tournament.competition,
        category: "senior",
        title: isFinal ? def.name : `${def.name} · Group ${tournament.group}`,
        label: round.label,
        host: NO_HOST,
        track: NO_TRACK,
        advancing: round.advancePerGroup,
      },
      teamOf: common.teamOf,
      candidatesOf: common.candidatesOf,
      waitingFor: common.waitingFor,
      riderOf: common.riderOf,
    };
  } else {
    const def = regioDefinitionSchema.parse(files.regio);
    const group = def.groups.find((item) => item.number === regio!.group);
    const round = def.rounds.find((item) => item.id === regio!.round);
    if (!group || (!round && regio!.round !== def.final.id)) return null;
    const regions = z.array(z.object({ id: z.string(), name: z.string() })).parse(files.regions);
    const region = regions.find((item) => item.id === group.regionId)?.name ?? group.regionId;
    const common = commonContext(world, historyId);

    context = {
      fixture: {
        id: historyId,
        competitionId: def.id,
        matchFormat: def.matchFormat,
        host: "",
      },
      head: {
        tag: "tournaments-regio",
        competition: "regio",
        category: "senior",
        title: `Regio · Group ${group.number} ${region}`,
        label: round?.label ?? def.final.label,
        host: NO_HOST,
        track: NO_TRACK,
        advancing: 0,
      },
      teamOf: common.teamOf,
      candidatesOf: common.candidatesOf,
      waitingFor: common.waitingFor,
      riderOf: common.riderOf,
    };
  }

  return {
    ...buildMatchView(context, stored.data),
    readOnly: true,
    locked: "this is a match of a finished season",
  };
}
