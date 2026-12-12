import Link from "next/link";
import { Flame } from "lucide-react";

import { Widget } from "@/components/data/widget";
import { PositionBadge } from "@/components/table/row-lead";
import { cn } from "@/lib/utils";
import type { EventHeatView, EventMatchView, EventStartView } from "@/sports/speedway/sim/team-event/view";
import { HELMETS, HelmetDot } from "../../../match/shared/helmet";
import { heatHref, riderHref, type EventParams } from "../../event-params";

const byPosition = (starts: readonly EventStartView[]) =>
  [...starts].sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.gate - b.gate);

function RiderChip({ start, params }: { start: EventStartView; params: EventParams }) {
  const content = (
    <>
      <HelmetDot helmet={start.helmet} />
      <span className="truncate">
        <span className="hidden sm:inline">{start.firstName} </span>
        <span className="sm:hidden">{start.firstName.charAt(0)}. </span>
        {start.lastName} ({start.points ?? 0})
      </span>
    </>
  );

  if (!start.riderId) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5 px-1 py-0.5 text-xs font-bold text-fg">
        {content}
      </span>
    );
  }

  return (
    <Link
      href={riderHref(params, start.riderId)}
      scroll={false}
      className="inline-flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-bold text-fg transition-colors hover:bg-surface-hover"
    >
      {content}
    </Link>
  );
}

function PairsScore({ heat }: { heat: EventHeatView }) {
  const pairs: { team: number; code: string; points: number }[] = [];
  for (const start of heat.starts) {
    if (start.team === null) continue;
    const existing = pairs.find((p) => p.team === start.team);
    if (existing) {
      existing.points += start.points ?? 0;
    } else {
      pairs.push({
        team: start.team,
        code: start.code ?? "?",
        points: start.points ?? 0,
      });
    }
  }

  if (pairs.length !== 2) return null;
  const [a, b] = pairs as [
    { team: number; code: string; points: number },
    { team: number; code: string; points: number },
  ];

  return (
    <span className="flex items-baseline gap-1.5 tabular-nums">
      <span className="text-xs font-bold text-fg-muted">
        {a.code}-{b.code}
      </span>
      <span className="text-sm font-black text-fg">
        {a.points}:{b.points}
      </span>
    </span>
  );
}

function TotalsPills({ heat }: { heat: EventHeatView }) {
  const entries = heat.starts.map((start, idx) => ({
    start,
    total: heat.totals[idx] ?? null,
  }));
  const ordered = [...entries].sort((a, b) => (a.start.team ?? 99) - (b.start.team ?? 99));

  return (
    <span className="flex items-center gap-1">
      {ordered.map(({ start, total }) => {
        const { color, text } = HELMETS[start.helmet];
        return (
          <span
            key={start.gate}
            className={cn(
              "inline-flex min-w-5 items-center justify-center rounded-md px-1 py-0.5 text-xs font-black tabular-nums",
              start.helmet === "white" && "ring-1 ring-line",
            )}
            style={{ backgroundColor: color, color: text }}
          >
            {total ?? "–"}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Every played heat in one line: number, cumulative team totals by gate in helmet colours,
 * and riders ordered by finishing place.
 */
export function HeatSummary({ match, params }: { match: EventMatchView; params: EventParams }) {
  const played = match.heats.filter((h) => h.played);
  if (played.length === 0) return null;

  return (
    <Widget
      icon={Flame}
      title="Heat summary"
      hint={`${played.length} ${played.length === 1 ? "heat" : "heats"} · tap a heat for details`}
    >
      <ol className="space-y-1.5">
        {played.map((heat) => (
          <li
            key={heat.number}
            className="flex items-center gap-2 rounded-xl border border-line p-1.5 sm:gap-3"
          >
            <Link
              href={heatHref(params, heat.number)}
              scroll={false}
              className="flex shrink-0 items-center gap-2 rounded-lg p-1 transition-colors hover:bg-surface-hover"
            >
              <PositionBadge value={heat.number} className="bg-fg/5 font-black text-fg" />
              {match.competition === "pairs" ? (
                <PairsScore heat={heat} />
              ) : (
                <TotalsPills heat={heat} />
              )}
            </Link>

            <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:justify-end sm:gap-x-3">
              {byPosition(heat.starts).map((start) => (
                <RiderChip key={start.gate} start={start} params={params} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Widget>
  );
}
