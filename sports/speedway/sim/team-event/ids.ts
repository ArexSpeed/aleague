/** Ids of the multi-nation matches. Client-safe: no data imports. */

export const TEAM_EVENT_TAGS = [
  "nation-fours",
  "nation-junior-fours",
  "nation-pairs",
  "nation-junior-pairs",
] as const;

export type TeamEventTag = (typeof TEAM_EVENT_TAGS)[number];

const TEAM_EVENT_ID = new RegExp(`^(${TEAM_EVENT_TAGS.join("|")})-(semi-\\d+|final)$`);

/** The competition of a multi-nation match id ("nation-pairs-final"), null for every other id. */
export function teamEventTagOf(fixtureId: string): TeamEventTag | null {
  return (TEAM_EVENT_ID.exec(fixtureId)?.[1] as TeamEventTag | undefined) ?? null;
}
