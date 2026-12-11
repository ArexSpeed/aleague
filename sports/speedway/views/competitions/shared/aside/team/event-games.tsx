import Link from "next/link";

import { cn } from "@/lib/utils";
import { sportPath } from "@/lib/paths";
import type { NationEventGame } from "@/sports/speedway/sim/team-event/stats";

const PLACE_TONE = [
  "bg-rank-gold text-rank-on-light",
  "bg-rank-silver text-rank-on-light",
  "bg-rank-bronze text-rank-on-dark",
];

const statusText = (game: NationEventGame) =>
  game.status === "finished"
    ? "Final result"
    : game.status === "in-progress"
      ? `Provisional · ${game.heatsPlayed}/${game.heatsTotal}`
      : "Not ridden yet";

/** One match of the nation: stage, status, place and points, a click opens the match page. */
function GameRow({ game }: { game: NationEventGame }) {
  return (
    <li>
      <Link
        href={sportPath("speedway", `matches/${game.id}`)}
        className="border-line bg-surface text-fg hover:bg-surface-hover flex items-center justify-between rounded-xl border p-2 text-xs transition-colors"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-fg-faint min-w-9 text-[10px] font-black">{game.label}</span>
          <span className="text-fg-muted truncate text-[11px] font-semibold">
            {statusText(game)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-black">
          <span
            className={cn(
              "flex size-5 items-center justify-center rounded-md text-[10px] shadow-xs",
              game.place
                ? (PLACE_TONE[game.place - 1] ?? "bg-surface-hover text-fg")
                : "text-fg-faint",
            )}
            aria-label="Place"
          >
            {game.place ?? "–"}
          </span>
          <span className="w-10 text-right">{game.points ?? "–"}</span>
        </div>
      </Link>
    </li>
  );
}

/** Panel tab "Games" of a nation in 4Teams or Pairs: SF1 / SF2 / Final with place and points. */
export function EventGames({ title, games }: { title: string; games: NationEventGame[] }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-fg text-xs font-bold tracking-wider uppercase">{title}</h3>
        <span className="text-brand text-[10px] font-bold">
          {games.length} {games.length === 1 ? "match" : "matches"}
        </span>
      </div>

      {games.length > 0 ? (
        <ul className="space-y-1.5 py-1">
          {games.map((game) => (
            <GameRow key={game.id} game={game} />
          ))}
        </ul>
      ) : (
        <p className="text-fg-faint px-1 text-xs font-semibold">No matches yet.</p>
      )}
    </section>
  );
}
