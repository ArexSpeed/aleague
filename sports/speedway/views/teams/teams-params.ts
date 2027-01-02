import type { ViewMode } from "@/components/toggle/view-mode-toggle";
import type { Metrics } from "@/components/toggle/metrics-toggle";
import { CLUB_STATS_SOURCES, type ClubStatsSource } from "@/sports/speedway/competitions-config";
import { CURRENT_SEASON_ID, SEASON_IDS, type SeasonId } from "@/sports/speedway/data/seasons";
import type { Division } from "@/sports/speedway/types/teams";
import type { SquadKind } from "@/sports/speedway/types/national-squad";
import type { RawSearchParams, SportId } from "@/sports/types";

export const TEAMS_TABS = [
  { id: "clubs", label: "Clubs" },
  { id: "nations", label: "Nations" },
  { id: "riders", label: "Riders" },
  { id: "transfers", label: "Transfers" },
  { id: "competition", label: "Competition" },
] as const;

export const PANEL_TABS = [
  { id: "info", label: "Info" },
  { id: "riders", label: "Riders" },
  { id: "stats", label: "Stats" },
  { id: "history", label: "History" },
] as const;

/** Tabs of the rider panel on the Riders tab (?riderPanel=). */
export const RIDER_PANEL_TABS = [
  { id: "stats", label: "Stats" },
  { id: "games", label: "Games" },
  { id: "skills", label: "Skills" },
  { id: "trophy", label: "Trophy" },
] as const;

export const SQUAD_KINDS = [
  { id: "open", label: "Open" },
  { id: "junior", label: "Junior" },
] as const satisfies readonly { id: SquadKind; label: string }[];

export const DIVISIONS = ["all", "east-gold", "west-gold", "east-silver", "west-silver"] as const;

export const DIVISION_LABELS: Record<Division, string> = {
  "east-gold": "East Gold",
  "west-gold": "West Gold",
  "east-silver": "East Silver",
  "west-silver": "West Silver",
};

export const CLUB_LEAGUE_ORDER = ["east-gold", "west-gold", "east-silver", "west-silver"] as const;

export type TeamsTab = (typeof TEAMS_TABS)[number]["id"];
export type PanelTab = (typeof PANEL_TABS)[number]["id"];
export type RiderPanelTab = (typeof RIDER_PANEL_TABS)[number]["id"];
export type DivisionFilter = (typeof DIVISIONS)[number];

export type TeamsParams = {
  sport: SportId;
  /** /<sport>/teams without query */
  basePath: string;
  tab: TeamsTab;
  division: DivisionFilter;
  view: ViewMode;
  /** Search text (name, short, region, city, division). */
  q: string;
  /** Selected club / nation: opens the aside (mobile drawer). */
  team: string | undefined;
  panel: PanelTab;
  squad: SquadKind;
  /** Club aside > Stats: the competition the numbers come from. */
  source: ClubStatsSource;
  /** Riders tab: selected club / nation / free agents (undefined = first club). */
  roster: string | undefined;
  /** Transfers tab: club or free agents (undefined = all teams). */
  transferTeam: string | undefined;
  /** Riders and Transfers tabs: season whose riders are listed. */
  season: SeasonId;
  /** Riders tab: Stats (league statistics of the season) or Skills. */
  metrics: Metrics;
  /** Riders tab: rider opened in the aside (mobile drawer). */
  rider: string | undefined;
  riderPanel: RiderPanelTab;
  /** Season of the rider panel; undefined = the season of the list. */
  riderSeason: SeasonId | undefined;
};

type Patch = Partial<Omit<TeamsParams, "sport" | "basePath">>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const pick = <T extends string>(v: string | undefined, allowed: readonly T[]): T | undefined =>
  allowed.find((item) => item === v);

export function parseTeamsParams(
  raw: RawSearchParams,
  basePath: string,
  sport: SportId,
): TeamsParams {
  return {
    sport,
    basePath,
    tab:
      pick(
        first(raw.tab),
        TEAMS_TABS.map((t) => t.id),
      ) ?? "clubs",
    division: pick(first(raw.division), DIVISIONS) ?? "all",
    view:
      pick(first(raw.view), ["compact", "detailed"] as const) ??
      (pick(
        first(raw.tab),
        TEAMS_TABS.map((tab) => tab.id),
      ) === "nations"
        ? "detailed"
        : "compact"),
    q: (first(raw.q) ?? "").trim(),
    team: first(raw.team) || undefined,
    panel:
      pick(
        first(raw.panel),
        PANEL_TABS.map((t) => t.id),
      ) ?? "info",
    squad:
      pick(
        first(raw.squad),
        SQUAD_KINDS.map((kind) => kind.id),
      ) ?? "open",
    source: pick(first(raw.source), CLUB_STATS_SOURCES) ?? "league",
    roster: first(raw.roster) || undefined,
    transferTeam: first(raw.transferTeam) || undefined,
    season: pick(first(raw.season), SEASON_IDS) ?? CURRENT_SEASON_ID,
    metrics: pick(first(raw.metrics), ["stats", "skills"] as const) ?? "skills",
    rider: first(raw.rider) || undefined,
    riderPanel:
      pick(
        first(raw.riderPanel),
        RIDER_PANEL_TABS.map((tab) => tab.id),
      ) ?? "stats",
    riderSeason: pick(first(raw.riderSeason), SEASON_IDS),
  };
}

/** Current URL state + changes. A key set to `undefined` is removed (defaults are never written). */
export function buildTeamsHref(params: TeamsParams, patch: Patch = {}): string {
  const next = {
    ...params,
    ...patch,
    view:
      patch.tab === "nations" && patch.view === undefined
        ? params.tab === "nations"
          ? params.view
          : "detailed"
        : (patch.view ?? params.view),
  };
  const query = new URLSearchParams();
  if (next.tab !== "clubs") query.set("tab", next.tab);
  if (next.division !== "all") query.set("division", next.division);
  if (next.view !== "compact") query.set("view", next.view);
  if (next.q) query.set("q", next.q);
  if (next.team) query.set("team", next.team);
  if (next.panel !== "info") query.set("panel", next.panel);
  if (next.squad !== "open") query.set("squad", next.squad);
  if (next.source !== "league") query.set("source", next.source);
  if ((next.tab === "riders" || next.tab === "transfers") && next.season !== CURRENT_SEASON_ID) {
    query.set("season", next.season);
  }
  if (next.tab === "transfers" && next.transferTeam) query.set("transferTeam", next.transferTeam);
  if (next.tab === "riders") {
    if (next.roster) query.set("roster", next.roster);
    if (next.metrics !== "skills") query.set("metrics", next.metrics);
    if (next.rider) query.set("rider", next.rider);
    if (next.riderPanel !== "stats") query.set("riderPanel", next.riderPanel);
    if (next.riderSeason) query.set("riderSeason", next.riderSeason);
  }
  const qs = query.toString();
  return qs ? `${params.basePath}?${qs}` : params.basePath;
}

export function matchesSearch(
  entry: {
    name: string;
    subName: string;
    short: string;
    fullName: string;
    region: string;
    city: string;
    division?: Division;
  },
  q: string,
): boolean {
  if (!q) return true;
  const haystack = [
    entry.name,
    entry.subName,
    entry.short,
    entry.fullName,
    entry.region,
    entry.city,
    entry.division ? DIVISION_LABELS[entry.division] : "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q.toLowerCase());
}
