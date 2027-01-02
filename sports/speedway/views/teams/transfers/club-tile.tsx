import { TeamLogo } from "@/components/data/team-logo";
import { cn } from "@/lib/utils";
import type { TransferTile } from "@/sports/speedway/types/transfers";
import { AddRiderRow, EditRiderRow } from "./tile-actions";

const ROW = "flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs";
const NUMBER = "text-fg-faint w-4 shrink-0 text-right text-[10px] font-bold tabular-nums";

/** Compact squad card: name, age, skill average; yellow = new in the club, red = missing. */
export function ClubTile({ club, editable }: { club: TransferTile; editable: boolean }) {
  const missing = [
    ...Array<string>(club.missingJuniors).fill("Missing junior"),
    ...Array<string>(club.missingRiders).fill("Missing rider"),
  ];

  return (
    <article className="bg-surface h-full rounded-xl p-2 shadow-xs">
      <header className="flex items-center gap-2 px-1.5 pb-1.5">
        <TeamLogo
          color={club.color}
          icon={club.icon}
          className="size-6 text-xs sm:size-6 sm:text-xs"
        />
        <h3 className="text-fg min-w-0 flex-1 truncate text-xs font-black uppercase">
          {club.name}
        </h3>
        <span className="text-fg-faint shrink-0 text-[10px] font-bold">
          {club.riders.length} · {club.juniors} U21
        </span>
      </header>

      <ul className="space-y-px">
        {club.riders.map((rider, index) => {
          const className = cn(ROW, rider.move && "bg-warning/35");
          const cells = (
            <>
              <span className={NUMBER}>{index + 1}</span>
              <span className="text-fg min-w-0 flex-1 truncate font-bold">{rider.name}</span>
              {rider.move ? (
                <span className="text-fg shrink-0 text-[10px] font-black">
                  {rider.move.from} → {rider.move.to}
                </span>
              ) : null}
              <span className="text-fg-muted w-5 shrink-0 text-right font-semibold">
                {rider.age}
              </span>
              <span className="text-fg w-8 shrink-0 text-right font-black tabular-nums">
                {rider.average.toFixed(1)}
              </span>
            </>
          );
          return (
            <li key={rider.id}>
              {editable ? (
                <EditRiderRow rider={rider.roster} className={className}>
                  {cells}
                </EditRiderRow>
              ) : (
                <div className={className}>{cells}</div>
              )}
            </li>
          );
        })}
        {missing.map((label, index) => {
          const className = cn(ROW, "bg-loss/15 text-loss font-black");
          const cells = (
            <>
              <span className={NUMBER} aria-hidden />
              <span>{label}</span>
            </>
          );
          return (
            <li key={index}>
              {editable ? (
                <AddRiderRow clubId={club.id} className={className}>
                  {cells}
                </AddRiderRow>
              ) : (
                <div className={className}>{cells}</div>
              )}
            </li>
          );
        })}
      </ul>

      {club.outgoing.length ? (
        <p className="text-fg-muted mt-1.5 px-1.5 text-[11px] font-semibold">
          <span className="font-black">OUT:</span> {club.outgoing.join(", ")}
        </p>
      ) : null}
    </article>
  );
}
