import type { RiderCompetitionId } from "../../types/rider-profile";

/** Competition and round of a two-team match, read from its id. Pure: works for every season. */

export type FixtureInfo = {
  competition: RiderCompetitionId;
  /** "R3", "R2 L1" (cup: round, leg), "G1", "SF", "F". */
  round: string;
  /** Sort key inside the competition. */
  order: number;
};

const REGULAR =
  /^(east-gold|west-gold|east-silver|west-silver|nation-league|nation-junior)-(?:regular|final)-(\d+)-\d+$/;
const CUP = /^(cup-supercup|cup)-r(\d+)-.*-(\d+)$/;

export function fixtureInfo(fixtureId: string): FixtureInfo | null {
  const regular = REGULAR.exec(fixtureId);
  if (regular) {
    const round = Number(regular[2]);
    return { competition: regular[1] as RiderCompetitionId, round: `R${round}`, order: round };
  }

  const cup = CUP.exec(fixtureId);
  if (cup) {
    const [, kind, round, leg] = cup;
    return {
      competition: kind === "cup-supercup" ? "supercup" : "cup",
      round: `R${round} L${leg}`,
      order: Number(round) * 10 + Number(leg),
    };
  }

  const games = /^nation-games-(?:group-(\d+)-\d+|semi-\d+|(third|final))$/.exec(fixtureId);
  if (games) {
    const [, group, medal] = games;
    if (group)
      return { competition: "nation-games", round: `G${Number(group)}`, order: Number(group) };
    if (medal === "third") return { competition: "nation-games", round: "3rd", order: 101 };
    if (medal === "final") return { competition: "nation-games", round: "F", order: 102 };
    return { competition: "nation-games", round: "SF", order: 100 };
  }

  return null;
}
