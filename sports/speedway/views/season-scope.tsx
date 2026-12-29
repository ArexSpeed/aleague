"use client";

import type { ReactNode } from "react";

import {
  CURRENT_SEASON_ID,
  setCurrentSeason,
  type SeasonId,
} from "@/sports/speedway/data/current-season";

/** Tells the client code which season the server runs (links and History ids depend on it). */
export function SeasonScope({ seasonId, children }: { seasonId: SeasonId; children: ReactNode }) {
  // During render on purpose: the children read it while they render. Safe to repeat.
  if (seasonId !== CURRENT_SEASON_ID) setCurrentSeason(seasonId);
  return children;
}
