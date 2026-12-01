import type { ClubPanelPart } from "@/sports/speedway/api/club-panel";
/** Tabs of the club aside panel (?panel=...), shared by every competition that shows it. */
export const PANEL_TABS = ["stats", "games", "riders", "details"] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

/** Heavier parts of the panel that the open tab needs; the other tabs load none. */
export const panelParts = (panel: PanelTab): ClubPanelPart[] =>
  panel === "riders" || panel === "games" ? [panel] : [];