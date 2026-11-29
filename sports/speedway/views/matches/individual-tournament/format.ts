import type { IndividualTournamentStatus } from "@/sports/speedway/api/individual";
import type { IndividualDivision } from "@/sports/speedway/types/individual";

export const DIVISION_LABEL: Record<IndividualDivision, string> = {
  junior: "Junior",
  open: "Open",
};

export const STATUS_LABEL: Record<IndividualTournamentStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  finished: "Finished",
};

export const WEATHER_LABEL = { sun: "Sunny", cloud: "Cloudy", rain: "Rain" } as const;

const SURFACE_LABEL = { soft: "Soft", medium: "Medium", hard: "Hard" } as const;
export const surfaceLabel = (surface: keyof typeof SURFACE_LABEL) => SURFACE_LABEL[surface];

export const gateLabel = (gate: number) => "ABCD"[gate - 1] ?? String(gate);
