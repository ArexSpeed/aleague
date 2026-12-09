import { NATION_EVENT_FIXTURES, NATIONS } from "@/sports/speedway/data/season";
import type { TeamEventTag } from "@/sports/speedway/sim/team-event/ids";
import type { TeamEventFixture } from "@/sports/speedway/types/team-event";

const NATION_BY_CODE = new Map(NATIONS.map((nation) => [nation.code, nation]));

/** One place of a multi-nation match: a nation, or a place that waits for an earlier match. */
export type TeamEventSlotView = {
  key: string;
  /** Nation code, null until the place is decided. */
  code: string | null;
  name: string;
  color: string | null;
  /** Small caption, e.g. "1st of Semifinal 1". */
  caption: string | null;
};

export type TeamEventMatchView = {
  id: string;
  stage: string;
  label: string;
  slots: TeamEventSlotView[];
};

export type TeamEventView = {
  tag: TeamEventTag;
  format: TeamEventFixture["matchFormat"];
  host: { code: string; name: string } | null;
  matches: TeamEventMatchView[];
};

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

/** Tag of a Nations competition from the page filters: fours or pairs, seniors or juniors. */
export function teamEventTag(
  competition: "fours" | "pairs",
  category: "senior" | "junior",
): TeamEventTag {
  return `nation-${category === "junior" ? "junior-" : ""}${competition}`;
}

/** Matches of one Nations competition with their nations and open places. No results yet. */
export function getTeamEvent(tag: TeamEventTag): TeamEventView {
  const fixtures = NATION_EVENT_FIXTURES.filter((fixture) => fixture.competitionId === tag);
  const labelOf = new Map(fixtures.map((fixture) => [fixture.stage, fixture.label]));
  const host = NATION_BY_CODE.get(fixtures[0]?.host ?? "");

  return {
    tag,
    format: fixtures[0]?.matchFormat ?? "pairs-8",
    host: host ? { code: host.code, name: host.name } : null,
    matches: fixtures.map((fixture) => ({
      id: fixture.id,
      stage: fixture.stage,
      label: fixture.label,
      slots: fixture.slots.map((slot, index): TeamEventSlotView => {
        if ("nation" in slot) {
          const nation = NATION_BY_CODE.get(slot.nation);
          return {
            key: `${fixture.id}-${index}`,
            code: slot.nation,
            name: nation?.name ?? slot.nation,
            color: nation?.color ?? null,
            caption: null,
          };
        }
        return {
          key: `${fixture.id}-${index}`,
          code: null,
          name: "TBD",
          color: null,
          caption: `${ORDINAL[slot.place - 1] ?? `${slot.place}th`} of ${labelOf.get(slot.stage) ?? slot.stage}`,
        };
      }),
    })),
  };
}
