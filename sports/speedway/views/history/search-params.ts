import { sportPath } from "@/lib/paths";
import { firstParam, pickOne, type RawSearchParams } from "@/lib/url-state";
import {
  COUNTRY_OPTIONS,
  NATION_COMPETITIONS,
  type CompetitionKind,
} from "@/sports/speedway/competitions-config";
import { INDIVIDUAL_DIVISIONS } from "@/sports/speedway/types/individual";
import {
  parseStatsQuery,
  STATS_QUERY_KEYS,
  type StatsQuery,
} from "@/sports/speedway/views/competitions/shared/stats/stats-query";

/**
 * URL state of the History page. The names of the params are the same as in Competitions,
 * so a link can be moved from one page to the other.
 */

export const HISTORY_TABS = [
  { id: "results", label: "Results" },
  { id: "stats", label: "Stats" },
  { id: "medals", label: "Medals" },
  { id: "records", label: "Records" },
  { id: "versus", label: "Versus" },
] as const;
export type HistoryTab = (typeof HISTORY_TABS)[number]["id"];

const KINDS: readonly CompetitionKind[] = ["league", "nation", "cup", "individual", "tournaments"];
const LEAGUE_GROUP_IDS = ["gold-west", "gold-east", "silver-west", "silver-east"] as const;
const REGIO_GROUP_IDS = ["all", "1", "2", "3", "4", "5", "6", "7", "8"] as const;
/** The Grand Prix qualifier (GPE) is not saved in History. */
export const HISTORY_FIELDS = [...COUNTRY_OPTIONS, { id: "gp", label: "GP" }] as const;
const CUPS = ["cup", "supercup"] as const;
const TOURNAMENTS = ["pairs", "fours", "regio"] as const;
const CATEGORIES = ["senior", "junior"] as const;
const VENUE_IDS = ["all", "home", "away"] as const;
const VIEW_IDS = ["detailed", "compact"] as const;
const METRIC_IDS = ["stats", "skills"] as const;
const TEAM_KINDS = ["clubs", "nations"] as const;

export type HistoryParams = {
  sport: string;
  tab: HistoryTab;
  kind: CompetitionKind;
  /** League only. */
  group: (typeof LEAGUE_GROUP_IDS)[number];
  /** Regio only (`group` in the URL). */
  regioGroup: (typeof REGIO_GROUP_IDS)[number];
  cup: (typeof CUPS)[number];
  tournament: (typeof TOURNAMENTS)[number];
  nation: (typeof NATION_COMPETITIONS)[number];
  category: (typeof CATEGORIES)[number];
  field: (typeof HISTORY_FIELDS)[number]["id"];
  division: (typeof INDIVIDUAL_DIVISIONS)[number];
  venue: (typeof VENUE_IDS)[number];
  view: (typeof VIEW_IDS)[number];
  /** Stats only: numbers or skills, and the filters and sorting of the table. */
  metrics: (typeof METRIC_IDS)[number];
  stats: StatsQuery;
  /** Versus only: what is compared and the two picked team ids, "" = not picked. */
  teams: (typeof TEAM_KINDS)[number];
  a: string;
  b: string;
  /** "" = not chosen: the latest finished season. */
  season: string;
};

export function parseHistoryParams(raw: RawSearchParams, sport: string): HistoryParams {
  const get = (key: string) => firstParam(raw[key]);
  const competition = get("competition");

  return {
    sport,
    tab: pickOne(
      HISTORY_TABS.map((tab) => tab.id),
      get("tab"),
      "results",
    ),
    kind: pickOne(KINDS, get("kind"), "league"),
    group: pickOne(LEAGUE_GROUP_IDS, get("group"), "gold-west"),
    regioGroup: pickOne(REGIO_GROUP_IDS, get("group"), "all"),
    cup: pickOne(CUPS, competition, "cup"),
    tournament: pickOne(TOURNAMENTS, competition, "pairs"),
    nation: pickOne(NATION_COMPETITIONS, competition, "league"),
    category: pickOne(CATEGORIES, get("category"), "senior"),
    field: pickOne(
      HISTORY_FIELDS.map((field) => field.id),
      get("country"),
      "ark",
    ),
    division: pickOne(INDIVIDUAL_DIVISIONS, get("division"), "open"),
    venue: pickOne(VENUE_IDS, get("venue"), "all"),
    view: pickOne(VIEW_IDS, get("view"), "detailed"),
    metrics: pickOne(METRIC_IDS, get("metrics"), "stats"),
    stats: parseStatsQuery(raw),
    teams: pickOne(TEAM_KINDS, get("teams"), "clubs"),
    a: get("a") ?? "",
    b: get("b") ?? "",
    season: get("season") ?? "",
  };
}

/** Link to the History page. Only the params of the selected kind go to the URL, defaults are left out. */
export function historyHref(sport: string, params: Partial<Omit<HistoryParams, "sport">>): string {
  const { kind = "league", nation = "league" } = params;
  const qs = new URLSearchParams();
  const add = (key: string, value: string | undefined, fallback = "") => {
    if (value && value !== fallback) qs.set(key, value);
  };

  add("tab", params.tab, "results");
  // Versus has its own selectors instead of the competition filters.
  if (params.tab === "versus") {
    add("teams", params.teams, "clubs");
    add("a", params.a);
    add("b", params.b);
    return `${sportPath(sport, "history")}?${qs}`;
  }
  add("kind", kind, "league");
  if (kind === "league") add("group", params.group, "gold-west");
  if (kind === "cup") add("competition", params.cup, "cup");
  if (kind === "nation") {
    add("competition", nation, "league");
    if (nation === "fours" || nation === "pairs") add("category", params.category, "senior");
  }
  if (kind === "tournaments") {
    add("competition", params.tournament, "pairs");
    if (params.tournament === "regio") add("group", params.regioGroup, "all");
  }
  if (kind === "individual") {
    add("country", params.field, "ark");
    add("division", params.division, "open");
  }
  add("venue", params.venue, "all");
  add("view", params.view, "detailed");
  add("season", params.season);
  if (params.tab === "stats") {
    add("metrics", params.metrics, "stats");
    for (const key of STATS_QUERY_KEYS) add(key, params.stats?.[key]);
  }

  const query = qs.toString();
  const base = sportPath(sport, "history");
  return query ? `${base}?${query}` : base;
}
