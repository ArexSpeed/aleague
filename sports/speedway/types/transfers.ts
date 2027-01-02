import type { SeasonId } from "@/sports/speedway/data/current-season";

export type TransferRider = {
  id: string;
  name: string;
  age: number;
  /** Mean of the five skills. */
  average: number;
  /** Club short names ("FA" = free agent); null = not transferred into this club. */
  move: { from: string; to: string } | null;
};

/** One club on Teams > Transfers > All teams. */
export type TransferTile = {
  id: string;
  leagueId: string;
  name: string;
  color: string;
  icon?: string;
  riders: TransferRider[];
  /** Names of the riders who left in this season. */
  outgoing: string[];
  juniors: number;
  missingJuniors: number;
  missingRiders: number;
};

export type ClubTransfers = {
  season: SeasonId;
  label: string;
  incoming: TransferRider[];
  outgoing: TransferRider[];
};
