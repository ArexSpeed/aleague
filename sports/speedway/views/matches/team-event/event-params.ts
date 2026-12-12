import type { RawSearchParams, SportId } from "@/sports/types";

export const EVENT_TABS = [
  { id: "info", label: "Info" },
  { id: "squads", label: "Squads" },
  { id: "heats", label: "Heats" },
  { id: "stats", label: "Stats" },
] as const;

/** The aside comes with the Points / Rider / Heat / Stats panels; the URL state is ready for it. */
export const EVENT_PANEL_TABS = [
  { id: "points", label: "Points" },
  { id: "rider", label: "Rider" },
  { id: "heat", label: "Heat" },
  { id: "stats", label: "Stats" },
] as const;

export const HEAT_FILTERS = ["all", "unplayed"] as const;

export type EventTab = (typeof EVENT_TABS)[number]["id"];
export type EventPanelTab = (typeof EVENT_PANEL_TABS)[number]["id"];
export type HeatFilter = (typeof HEAT_FILTERS)[number];

export type EventParams = {
  sport: SportId;
  matchId: string;
  /** /<sport>/matches/<id> without query */
  basePath: string;
  tab: EventTab;
  panel: EventPanelTab | undefined;
  rider: string | undefined;
  heat: number | undefined;
  show: HeatFilter;
};

type Patch = Partial<Pick<EventParams, "tab" | "panel" | "rider" | "heat" | "show">>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const pick = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((item) => item === value);

export function parseEventParams(
  raw: RawSearchParams,
  basePath: string,
  sport: SportId,
  matchId: string,
): EventParams {
  const heat = Number(first(raw.heat));
  const rawTab = first(raw.tab);
  const normalizedTab = rawTab === "table" ? "stats" : rawTab;
  return {
    sport,
    matchId,
    basePath,
    tab:
      pick(
        normalizedTab,
        EVENT_TABS.map((t) => t.id),
      ) ?? "info",
    panel: pick(
      first(raw.panel),
      EVENT_PANEL_TABS.map((t) => t.id),
    ),
    rider: first(raw.rider) || undefined,
    heat: Number.isInteger(heat) && heat >= 1 ? heat : undefined,
    show: pick(first(raw.show), HEAT_FILTERS) ?? "all",
  };
}

/** Mobile drawer is open once something was picked (a rider, a heat or an aside tab). */
export const isAsideOpen = (params: EventParams) =>
  params.panel !== undefined || params.rider !== undefined || params.heat !== undefined;

/** Current URL state + changes. A key set to `undefined` is removed from the URL. */
export function buildEventHref(params: EventParams, patch: Patch = {}): string {
  const next = {
    tab: params.tab,
    panel: params.panel,
    rider: params.rider,
    heat: params.heat,
    show: params.show,
    ...patch,
  };

  const query = new URLSearchParams();
  if (next.tab !== "info") query.set("tab", next.tab);
  if (next.panel) query.set("panel", next.panel);
  if (next.rider) query.set("rider", next.rider);
  if (next.heat) query.set("heat", String(next.heat));
  if (next.show !== "all") query.set("show", next.show);

  const qs = query.toString();
  return qs ? `${params.basePath}?${qs}` : params.basePath;
}

export const riderHref = (params: EventParams, riderId: string) =>
  buildEventHref(params, { panel: "rider", rider: riderId });

export const heatHref = (params: EventParams, heat: number) =>
  buildEventHref(params, { panel: "heat", heat });
