import { cn } from "@/lib/utils";
import type { ClubTransfers, TransferRider } from "@/sports/speedway/types/transfers";

function Row({ rider, direction }: { rider: TransferRider; direction: "IN" | "OUT" }) {
  return (
    <li className="bg-surface flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm">
      <span
        className={cn(
          "w-9 shrink-0 text-xs font-black",
          direction === "IN" ? "text-win" : "text-loss",
        )}
      >
        {direction}
      </span>
      <span className="text-fg min-w-0 flex-1 truncate font-bold">{rider.name}</span>
      <span className="text-fg-muted w-6 shrink-0 text-right font-semibold">{rider.age}</span>
      <span className="text-fg w-10 shrink-0 text-right font-black tabular-nums">
        {rider.average.toFixed(1)}
      </span>
      <span className="text-fg-muted w-24 shrink-0 text-right text-xs font-black">
        {rider.move?.from} → {rider.move?.to}
      </span>
    </li>
  );
}

/** One club: its transfers season by season, one under another. */
export function TeamTransfers({ seasons }: { seasons: ClubTransfers[] }) {
  return (
    <div className="mt-3 max-w-3xl space-y-5">
      {seasons.map(({ season, label, incoming, outgoing }) => (
        <section key={season}>
          <h2 className="text-fg-muted mb-2 text-xs font-black tracking-wider uppercase">
            {label}
          </h2>
          {incoming.length + outgoing.length === 0 ? (
            <p className="text-fg-faint text-sm font-semibold">No transfers</p>
          ) : (
            <ul className="space-y-1">
              {incoming.map((rider) => (
                <Row key={rider.id} rider={rider} direction="IN" />
              ))}
              {outgoing.map((rider) => (
                <Row key={rider.id} rider={rider} direction="OUT" />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
