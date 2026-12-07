import type { IndividualRiderView } from "@/sports/speedway/api/individual";

export type RiderPanelResult = {
  /** "T1" in a national cycle, "R1" in the GP. */
  label: string;
  /** Tournament page, null while nothing was ridden. */
  href: string | null;
  place: number | null;
  /** Heat points of a GP round; a national cycle has no separate score. */
  score?: number | null;
  /** What counts in the classification. */
  points: number | null;
};

/** Everything the rider panel shows, the same shape for a national cycle and the GP. */
export type RiderPanelData = IndividualRiderView & {
  /** Place in the classification, null before the first tournament. */
  place: number | null;
  total: number;
  wins: number;
  podiums: number;
  /** Most points one tournament can give: the full height of a chart bar. */
  chartMax: number;
  results: RiderPanelResult[];
};
