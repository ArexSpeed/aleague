import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { DIVISION_LABEL } from "../format";

/** Top of every aside panel: "Tournament report" label, the cycle and the heats ridden. */
export function AsideHeader({ tournament }: { tournament: IndividualTournamentData }) {
  return (
    <header className="shrink-0 pb-3">
      <p className="flex items-center gap-2 text-[10px] font-black tracking-widest text-brand uppercase">
        <span className="size-2 rounded-full bg-brand" aria-hidden />
        Tournament report
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-black text-fg uppercase">
          {tournament.nation.code} · {DIVISION_LABEL[tournament.division]} · T{tournament.tournament}
        </span>
        <span className="shrink-0 rounded-lg bg-fg/10 px-2 py-0.5 text-center font-mono text-sm font-black text-fg">
          {tournament.heatsPlayed}/{tournament.heatsTotal}
        </span>
      </div>
    </header>
  );
}