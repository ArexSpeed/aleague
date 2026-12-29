import { z } from "zod";

import { NATION_EVENT_FIXTURES, NATIONS, RIDERS } from "@/sports/speedway/data/season";
import { classifyEvent, eventPlaces, getEventFormat } from "@/sports/speedway/engine/v1/event";
import { loadResolveInput } from "@/sports/speedway/sim/team-event/context";
import { competitionPlaces, resolveSlots } from "@/sports/speedway/sim/team-event/resolve";
import type { TeamEventTag } from "@/sports/speedway/sim/team-event/ids";
import { computeEventRiderStats } from "@/sports/speedway/sim/team-event/stats";
import { getStoredTeamEvents } from "@/sports/speedway/sim/team-event/store";
import { leagueRiderSchema, type LeagueRiderWithSkills } from "@/sports/speedway/types/league";
import type { TeamEventFixture } from "@/sports/speedway/types/team-event";
import { mapRawRiderToLeagueRider, skillsOf } from "./league";
import { seasonMap } from "@/sports/speedway/data/current-season";

const NATION_BY_CODE = seasonMap(() => NATIONS.map((nation) => [nation.code, nation]));

export type TeamEventSlotView = {
  key: string;
  code: string | null;
  name: string;
  color: string | null;
  caption: string | null;
};

export type TeamEventRowView = {
  code: string;
  name: string;
  color: string | null;
  position: number;
  points: number;
  rides: number;
  places: [number, number, number];
};

export type TeamEventMatchView = {
  id: string;
  stage: string;
  label: string;
  slots: TeamEventSlotView[];
  status: "not-started" | "in-progress" | "finished";
  heatsPlayed: number;
  heatsTotal: number;
  rows: TeamEventRowView[] | null;
};

export type TeamEventPlaceView = {
  place: number;
  code: string | null;
  name: string;
  color: string | null;
};

export type TeamEventView = {
  tag: TeamEventTag;
  format: TeamEventFixture["matchFormat"];
  host: { code: string; name: string } | null;
  matches: TeamEventMatchView[];
  places: TeamEventPlaceView[];
  seededByLeague: boolean;
};

export function teamEventTag(
  competition: "fours" | "pairs",
  category: "senior" | "junior",
): TeamEventTag {
  return `nation-${category === "junior" ? "junior-" : ""}${competition}`;
}

export async function getTeamEvent(tag: TeamEventTag): Promise<TeamEventView> {
  const input = await loadResolveInput(tag);
  const fixtures = input.fixtures;
  const host = NATION_BY_CODE.get(fixtures[0]?.host ?? "");
  const nationView = (code: string | null) => {
    const nation = code ? NATION_BY_CODE.get(code) : undefined;
    return { code, name: code ? (nation?.name ?? code) : "TBD", color: nation?.color ?? null };
  };

  const matches = fixtures.map((fixture): TeamEventMatchView => {
    const format = getEventFormat(fixture.matchFormat);
    const stored = input.stored.get(fixture.id);
    const resolved = resolveSlots(input, fixture);

    let rows: TeamEventRowView[] | null = null;
    if (stored && stored.heats.length > 0) {
      const table = classifyEvent(format, stored.heats);
      const { order } = eventPlaces(format, stored.heats);
      rows = order.map((team, index) => {
        const row = table.find((item) => item.team === team)!;
        const code = stored.nations[team]!;
        return {
          ...nationView(code),
          code,
          position: index + 1,
          points: row.points,
          rides: row.rides,
          places: [row.places[0], row.places[1], row.places[2]],
        };
      });
    }

    const heatsPlayed = stored?.heats.length ?? 0;
    return {
      id: fixture.id,
      stage: fixture.stage,
      label: fixture.label,
      slots: resolved.map((slot, index): TeamEventSlotView => ({
        key: `${fixture.id}-${index}`,
        ...nationView(slot.nation),
        caption: slot.nation ? null : slot.caption,
      })),
      status:
        heatsPlayed >= format.heats.length
          ? "finished"
          : heatsPlayed > 0
            ? "in-progress"
            : "not-started",
      heatsPlayed,
      heatsTotal: format.heats.length,
      rows,
    };
  });

  return {
    tag,
    format: fixtures[0]?.matchFormat ?? "pairs-8",
    host: host ? { code: host.code, name: host.name } : null,
    matches,
    places: competitionPlaces(input).map((item) => ({
      place: item.place,
      ...nationView(item.nation),
    })),
    seededByLeague: input.leagueOrder !== null,
  };
}

/**
 * Riders with at least one heat in the matches of one competition (tag), in the shape the league Stats tab
 * uses. The "team" of a rider is his nation, so a click leads to the nation aside. No match yet = empty list.
 */
export async function getTeamEventStatsView(tag: TeamEventTag): Promise<LeagueRiderWithSkills[]> {
  const ids = NATION_EVENT_FIXTURES.filter((fixture) => fixture.competitionId === tag).map(
    (fixture) => fixture.id,
  );
  const stats = computeEventRiderStats(await getStoredTeamEvents(ids), tag);
  const raws = RIDERS.filter((rider) => stats.has(rider.id));

  const riders = z.array(leagueRiderSchema).parse(
    raws.map((raw) => {
      const code = raw.nation ?? "";
      const nation = NATION_BY_CODE.get(code);
      return {
        ...mapRawRiderToLeagueRider(raw, stats.get(raw.id)),
        teamId: code,
        teamName: nation?.name ?? code,
        teamSubName: "",
        teamColor: nation?.color ?? "#64748b",
        teamIcon: code,
      };
    }),
  );
  return riders.map((rider, index) => ({ ...rider, skills: skillsOf(raws[index]!) }));
}
