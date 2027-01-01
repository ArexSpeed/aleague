import { resolveLeagueIds } from "@/sports/speedway/api/league";
import type { HistoryCompetitionId } from "@/sports/speedway/api/competition-history";
import type { RiderCompetitionId } from "@/sports/speedway/types/rider-profile";
import type { HistoryParams } from "./search-params";

/** The competition picked by the filter lines, under the ids History is saved with. */

const nationId = ({ nation, category }: HistoryParams) =>
  (category === "junior" && (nation === "fours" || nation === "pairs")
    ? `nation-junior-${nation}`
    : `nation-${nation}`) as Extract<RiderCompetitionId, `nation-${string}`>;

/** Ids of the season files of places and matches. Regio is its 8 groups together. */
export function archiveIds(params: HistoryParams): string[] {
  switch (params.kind) {
    case "league":
      return resolveLeagueIds(params.group);
    case "nation":
      return [nationId(params)];
    case "cup":
      return [`cup-${params.cup}`];
    case "tournaments":
      return params.tournament === "regio"
        ? Array.from({ length: 8 }, (_, i) => `tournaments-regio-g${i + 1}`)
        : [`tournaments-${params.tournament}`];
    case "individual": {
      const { field, division } = params;
      const id: HistoryCompetitionId =
        field === "gp" ? `individual-gp-${division}` : `individual-country-${field}-${division}`;
      return [id];
    }
  }
}

/** Id of the riders' numbers. `nation` narrows a national championship, which has no id of its own. */
export function riderCompetition(params: HistoryParams): {
  id: RiderCompetitionId;
  nation?: string;
} {
  switch (params.kind) {
    case "league":
      return { id: resolveLeagueIds(params.group)[0] as RiderCompetitionId };
    case "nation":
      return { id: nationId(params) };
    case "cup":
      return { id: params.cup };
    case "tournaments":
      return { id: `tournaments-${params.tournament}` };
    case "individual":
      return params.field === "gp"
        ? { id: `gp-${params.division}` }
        : { id: `country-${params.division}`, nation: params.field.toUpperCase() };
  }
}
