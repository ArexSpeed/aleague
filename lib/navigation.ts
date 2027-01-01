import { History, House, LayoutGrid, Shield, Trophy, type LucideIcon } from "lucide-react";

import { sportPath } from "./paths";

export type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Where the link goes, relative to the sport (/<sport>/<path>). No path = popup trigger (More). */
  path?: string;
  /** Section prefix used to highlight the item on its subpages. Defaults to `path`. */
  section?: string;
  /** Other pages of the section that are not under `section`; they highlight the item too. */
  also?: string[];
};

export type ResolvedNavItem = NavItem & {
  href?: string;
  sectionHref?: string;
  alsoHrefs?: string[];
};

/** Single source of truth for SideNav (desktop) and BottomNav (mobile). */
export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", icon: House, path: "home", also: ["season-summary"] },
  // Until there is a competitions submenu, the icon opens the league directly.
  {
    id: "competitions",
    label: "Competitions",
    icon: Trophy,
    path: "competitions",
    section: "competitions",
  },
  { id: "teams", label: "Teams", icon: Shield, path: "teams" },
  { id: "history", label: "History", icon: History, path: "history" },
  { id: "more", label: "More", icon: LayoutGrid },
];

/** Nav items with real URLs for the given sport. */
export function getNavItems(sport: string): ResolvedNavItem[] {
  return NAV_ITEMS.map((item) => ({
    ...item,
    href: item.path ? sportPath(sport, item.path) : undefined,
    sectionHref: item.path ? sportPath(sport, item.section ?? item.path) : undefined,
    alsoHrefs: item.also?.map((path) => sportPath(sport, path)),
  }));
}

export function isNavItemActive(pathname: string, item: ResolvedNavItem): boolean {
  if (!item.sectionHref) return false;
  return [item.sectionHref, ...(item.alsoHrefs ?? [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
