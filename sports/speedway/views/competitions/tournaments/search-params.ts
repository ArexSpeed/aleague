import { competitionsHref } from "@/lib/paths";
import {
  defineFilters,
  filterEntries,
  firstParam,
  parseFilters,
  pickOne,
  type FilterValues,
  type RawSearchParams,
} from "@/lib/url-state";
import {
  CLUB_STATS_SOURCES,
  getCompetitionKind,
  type ClubStatsSource,
} from "@/sports/speedway/competitions-config";
import {
  PANEL_TABS,
  type PanelTab,
} from "@/sports/speedway/views/competitions/shared/aside/panel-tabs";

export const TOURNAMENT_COMPETITIONS = ["pairs", "fours", "regio"] as const;
export type TournamentCompetition = (typeof TOURNAMENT_COMPETITIONS)[number];

export const TOURNAMENT_ROUNDS = ["r1", "r2", "sf", "final"] as const;
export type TournamentRound = (typeof TOURNAMENT_ROUNDS)[number];

/** Regio has 8 groups; "all" shows every group. */
export const REGIO_GROUPS = ["all", "1", "2", "3", "4", "5", "6", "7", "8"] as const;

/** Same description style as the league and the cup. `group` is used by Regio only (see the href builder). */
export const TOURNAMENTS_FILTERS = defineFilters({
  group: { values: REGIO_GROUPS, default: "all", tabs: ["table", "fixtures", "stats"] },
  view: {
    values: ["detailed", "compact"],
    default: "detailed",
    tabs: ["table", "fixtures", "stats"],
  },
  metrics: { values: ["stats", "skills"], default: "stats", tabs: ["stats"] },
});

export type TournamentParams = FilterValues<typeof TOURNAMENTS_FILTERS> & {
  sport: string;
  kind: "tournaments";
  competition: TournamentCompetition;
  tab: string;
  /** Pairs and Fours only (Fixtures tab). */
  round: TournamentRound;
  team?: string | undefined;
  /** Tab of the club aside, like in the league and the cup. */
  panel: PanelTab;
  source: ClubStatsSource;
  preview?: boolean;
  base: string;
};

export function parseTournamentParams(
  raw: RawSearchParams,
  base: string,
  sport: string,
): TournamentParams {
  const kind = getCompetitionKind("tournaments");
  const tab = firstParam(raw.tab);
  const preview = firstParam(raw.preview);

  return {
    ...parseFilters(TOURNAMENTS_FILTERS, raw),
    sport,
    kind: "tournaments",
    base,
    competition: pickOne(
      TOURNAMENT_COMPETITIONS,
      firstParam(raw.competition)?.toLowerCase(),
      "pairs",
    ),
    tab: kind.tabs.some((item) => item.id === tab) ? tab! : kind.defaultParams.tab!,
    round: pickOne(TOURNAMENT_ROUNDS, firstParam(raw.round)?.toLowerCase(), "r1"),
    team: firstParam(raw.team),
    panel: pickOne(PANEL_TABS, firstParam(raw.panel), "stats"),
    source: pickOne(CLUB_STATS_SOURCES, firstParam(raw.source), "tournaments"),
    /** Club picked from a list; the aside club panel comes later. */
    preview: preview === "1" || preview === "drawn",
  };
}

export type TournamentPatch = Partial<Omit<TournamentParams, "sport" | "kind" | "base">>;

/** Link to the tournaments page with `patch` applied; default values are left out of the URL. */
export function buildTournamentHref(params: TournamentParams, patch: TournamentPatch = {}): string {
  const next = { ...params, ...patch };
  const filters = new Map(filterEntries(TOURNAMENTS_FILTERS, next, next.tab));
  const regio = next.competition === "regio";
  const rounds = next.tab === "fixtures" && !regio;

  return competitionsHref({
    sport: next.sport,
    kind: "tournaments",
    competition: next.competition,
    tab: next.tab,
    round: rounds && next.round !== "r1" ? next.round : undefined,
    team: next.team,
    panel: next.panel !== "stats" ? next.panel : undefined,
    source: next.source !== "tournaments" ? next.source : undefined,
    preview: rounds && next.preview ? "drawn" : undefined,
    group: regio ? filters.get("group") : undefined,
    view: filters.get("view"),
    metrics: filters.get("metrics"),
  });
}
