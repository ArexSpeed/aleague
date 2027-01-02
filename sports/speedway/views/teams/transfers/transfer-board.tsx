import type { TransferTile } from "@/sports/speedway/types/transfers";
import { CLUB_LEAGUE_ORDER, DIVISION_LABELS } from "../teams-params";
import { ClubTile } from "./club-tile";

/** All teams: tiles side by side, grouped by the league of the selected season. */
export function TransferBoard({
  tiles,
  editable,
}: {
  tiles: TransferTile[];
  /** Only inside RosterEditorProvider: rows open Edit / Add rider. */
  editable: boolean;
}) {
  return (
    <div className="mt-3 space-y-5">
      {CLUB_LEAGUE_ORDER.map((leagueId) => {
        const clubs = tiles.filter((tile) => tile.leagueId === leagueId);
        if (!clubs.length) return null;
        return (
          <section key={leagueId}>
            <h2 className="text-fg-muted mb-2 text-xs font-black tracking-wider uppercase">
              {DIVISION_LABELS[leagueId]}
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {clubs.map((club) => (
                <li key={club.id}>
                  <ClubTile club={club} editable={editable} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
