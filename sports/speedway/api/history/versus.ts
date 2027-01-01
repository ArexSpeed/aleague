import { headToHead, meetings } from "@/sports/speedway/sim/history/versus";
import { resolveLeagueIds } from "@/sports/speedway/api/league";
import { getHistoryMatches } from "./matches";

export type VersusTeams = "clubs" | "nations";

const idsOf = (teams: VersusTeams) =>
  teams === "nations"
    ? [
        "nation-league",
        "nation-junior",
        "nation-games",
        "nation-fours",
        "nation-junior-fours",
        "nation-pairs",
        "nation-junior-pairs",
      ]
    : [
        ...resolveLeagueIds(undefined),
        "cup-cup",
        "cup-supercup",
        "tournaments-pairs",
        "tournaments-fours",
        ...Array.from({ length: 8 }, (_, i) => `tournaments-regio-g${i + 1}`),
      ];

/** The teams to pick from and, once two of them are picked, everything they rode against each other. */
export async function getVersus(kind: VersusTeams, a: string, b: string) {
  const { matches, stages, teams } = await getHistoryMatches(idsOf(kind));
  const options = [...teams.values()].sort((x, y) => x.name.localeCompare(y.name));
  const picked = a !== b && teams.has(a) && teams.has(b);
  return {
    options,
    teams,
    result: picked ? { record: headToHead(matches, a, b), meetings: meetings(stages, a, b) } : null,
  };
}
