import Link from "next/link";

import type { RiderGameGroup, RiderGameView } from "@/sports/speedway/api/rider-profile";
import { cn } from "@/lib/utils";
import { CompetitionHeading, EmptyPanel } from "./competition-heading";

/** Round, teams (the rider's one is bold), match score, rider's heats and points. */
function GameRow({ game, badge }: { game: RiderGameView; badge: string }) {
  const team = (side: "home" | "away") =>
    cn(game.side === side ? "font-black text-fg" : "font-semibold text-fg-faint");

  return (
    <li>
      <Link
        href={game.href}
        className="border-line bg-surface text-fg hover:bg-surface-hover flex items-center gap-2 rounded-xl border p-2 text-xs transition-colors"
      >
        <span className="text-fg-faint w-9 shrink-0 text-[10px] font-black">{game.round}</span>
        <span className="bg-fg/5 text-fg-muted flex h-5 w-8 shrink-0 items-center justify-center rounded-md text-[10px] font-black">
          {badge}
        </span>
        <span className="min-w-0 flex-1 truncate">
          <span className={team("home")}>{game.home}</span>
          <span className="text-fg-faint"> - </span>
          <span className={team("away")}>{game.away}</span>
          <span className="text-fg-faint ml-2 text-[10px] font-bold">
            {game.homeScore}:{game.awayScore}
          </span>
        </span>
        <span title="Heats" className="text-fg-muted w-7 shrink-0 text-center font-semibold">
          {game.heats}
        </span>
        <span
          title="Points + bonus"
          className="bg-brand text-brand-foreground flex h-6 w-10 shrink-0 items-center justify-center rounded-md font-extrabold"
        >
          {game.points}
          {game.bonus > 0 ? `+${game.bonus}` : ""}
        </span>
      </Link>
    </li>
  );
}

/** Panel tab "Games": the two-team matches of the season, grouped by competition. */
export function RiderGames({ groups }: { groups: RiderGameGroup[] }) {
  if (groups.length === 0) return <EmptyPanel text="No matches in this season yet." />;

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.competition}>
          <CompetitionHeading
            badge={group.badge}
            label={group.label}
            note={`${group.games.length} matches`}
          />
          <div
            className="text-fg-faint flex justify-end gap-2 px-2 pb-1 text-[10px] font-bold uppercase"
            aria-hidden
          >
            <span className="w-7 text-center">H</span>
            <span className="w-10 text-center">Pts</span>
          </div>
          <ul className="space-y-1.5">
            {group.games.map((game) => (
              <GameRow key={game.id} game={game} badge={group.badge} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
