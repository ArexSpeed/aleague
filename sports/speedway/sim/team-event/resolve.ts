import { classifyEvent, eventPlaces, getEventFormat } from "@/sports/speedway/engine/v1/event";
import type { StoredTeamEvent, TeamEventDefinition, TeamEventFixture } from "@/sports/speedway/types/team-event";

export type ResolveInput = {
  definition: TeamEventDefinition;
  fixtures: readonly TeamEventFixture[];
  leagueOrder: readonly string[] | null;
  stored: ReadonlyMap<string, StoredTeamEvent>;
};

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export const seedOrderOf = (input: ResolveInput): readonly string[] =>
  input.leagueOrder ?? input.definition.seedOrder;

const fixtureOfStage = (input: ResolveInput, stage: string) =>
  input.fixtures.find((fixture) => fixture.stage === stage);

export function stageOrder(input: ResolveInput, stage: string): string[] | null {
  const fixture = fixtureOfStage(input, stage);
  const stored = fixture ? input.stored.get(fixture.id) : undefined;
  if (!fixture || !stored) return null;
  const places = eventPlaces(getEventFormat(fixture.matchFormat), stored.heats);
  return places.complete ? places.order.map((team) => stored.nations[team]!) : null;
}

export type ResolvedSlot = { nation: string | null; caption: string | null };

export function resolveSlots(input: ResolveInput, fixture: TeamEventFixture): ResolvedSlot[] {
  const seeds = seedOrderOf(input);
  return fixture.slots.map((slot): ResolvedSlot => {
    if ("nation" in slot) {
      const seed = input.definition.seedOrder.indexOf(slot.nation);
      return { nation: seeds[seed] ?? slot.nation, caption: null };
    }
    const order = stageOrder(input, slot.stage);
    const label = fixtureOfStage(input, slot.stage)?.label ?? slot.stage;
    return {
      nation: order?.[slot.place - 1] ?? null,
      caption: `${ORDINAL[slot.place - 1] ?? `${slot.place}th`} of ${label}`,
    };
  });
}

export function resolveNations(input: ResolveInput, fixture: TeamEventFixture): string[] | null {
  const slots = resolveSlots(input, fixture);
  return slots.every((slot) => slot.nation) ? slots.map((slot) => slot.nation!) : null;
}

export function lockedReason(input: ResolveInput, fixture: TeamEventFixture): string | null {
  for (const later of input.fixtures) {
    const takes = later.slots.some((slot) => "stage" in slot && slot.stage === fixture.stage);
    const started = (input.stored.get(later.id)?.heats.length ?? 0) > 0;
    if (takes && started) return `${later.label} has started`;
  }
  return null;
}

export function idleDependents(input: ResolveInput, fixture: TeamEventFixture): string[] {
  return input.fixtures
    .filter(
      (later) =>
        later.slots.some((slot) => "stage" in slot && slot.stage === fixture.stage) &&
        input.stored.has(later.id) &&
        input.stored.get(later.id)!.heats.length === 0,
    )
    .map((later) => later.id);
}

export type CompetitionPlace = { place: number; nation: string | null };

export function competitionPlaces(input: ResolveInput): CompetitionPlace[] {
  const total = input.definition.seedOrder.length;
  const places: CompetitionPlace[] = Array.from({ length: total }, (_, i) => ({
    place: i + 1,
    nation: null,
  }));
  const stages = input.definition.stages;
  const last = stages[stages.length - 1]!;

  stageOrder(input, last.id)?.forEach((nation, i) => (places[i]!.nation = nation));

  const semis = stages.slice(0, -1);
  if (semis.length === 0) return places;

  const seeds = seedOrderOf(input);
  const results = semis.map((semi) => {
    const fixture = fixtureOfStage(input, semi.id)!;
    const stored = input.stored.get(fixture.id);
    const order = stageOrder(input, semi.id);
    if (!stored || !order) return null;
    const table = classifyEvent(getEventFormat(fixture.matchFormat), stored.heats);
    const points = new Map(table.map((row) => [stored.nations[row.team]!, row.points]));
    return { order, points };
  });
  if (results.some((result) => !result)) return places;

  const advancing = last.id && "qualifiers" in last ? last.qualifiers.length / semis.length : 2;
  let next = advancing * semis.length;
  for (let rank = advancing; rank < (results[0]!.order.length ?? 0); rank++) {
    const group = results
      .map((result) => result!.order[rank]!)
      .map((nation, i) => ({ nation, points: results[i]!.points.get(nation) ?? 0 }))
      .sort((a, b) => b.points - a.points || seeds.indexOf(a.nation) - seeds.indexOf(b.nation));
    for (const item of group) places[next++]!.nation = item.nation;
  }
  return places;
}
