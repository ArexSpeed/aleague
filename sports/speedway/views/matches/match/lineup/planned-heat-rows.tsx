"use client";

import { ArrowLeftRight } from "lucide-react";

import { PersonName } from "@/components/table/row-lead";
import { heatKey, squadKey, useLineupStore } from "@/sports/speedway/stores/match-lineup";
import type { HeatRider } from "@/sports/speedway/types/match";
import { HelmetBadge } from "../shared/helmet";
import { useLineup } from "./lineup-provider";

function PlannedRow({ heat, start }: { heat: number; start: HeatRider }) {
  const { matchId, openSlot, canEdit } = useLineup();
  const heatOverride = useLineupStore((s) => s.heat[heatKey(matchId, heat, start.gate)]);
  const squadOverride = useLineupStore((s) => s.squad[squadKey(matchId, start.side, start.number)]);

  // Order of priority: this heat only > the squad slot > the announced rider.
  const rider = heatOverride?.rider ?? squadOverride;
  const first = rider?.firstName ?? start.firstName;
  const last = rider?.lastName ?? start.lastName;
  const currentId = rider?.id ?? start.riderId;
  const displayNumber = rider?.number ?? start.number;
  const replaced =
    heatOverride && rider?.id !== start.riderId ? `${start.firstName} ${start.lastName}` : null;

  return (
    <li className="group flex items-center gap-2 rounded-lg px-1 py-1">
      <HelmetBadge helmet={start.helmet} number={displayNumber} />
      <div className="min-w-0 flex-1">
        <PersonName first={first} last={last} />
        {replaced ? (
          <div className="text-fg-faint text-[10px] font-semibold">Replaced: {replaced}</div>
        ) : null}
      </div>
      {heatOverride?.kind === "tactic" ? (
        <span className="bg-fg/10 text-fg-muted rounded px-1.5 py-0.5 text-[10px] font-black uppercase">
          Tactic
        </span>
      ) : null}
      {canEdit ? (
        <button
          type="button"
          aria-label={`Change rider, heat ${heat}, gate ${start.gate}`}
          onClick={() =>
            openSlot({
              type: "heat",
              side: start.side,
              number: start.number,
              heat,
              gate: start.gate,
              helmet: start.helmet,
              currentId,
            })
          }
          className="bg-brand/10 text-brand hover:bg-brand/20 ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition-colors"
        >
          <ArrowLeftRight className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Change</span>
        </button>
      ) : null}
    </li>
  );
}

/** Heat that has not been run: the planned riders, each with a Change button. */
export function PlannedHeatRows({ heat, riders }: { heat: number; riders: HeatRider[] }) {
  return (
    <ul className="space-y-0.5">
      {riders.map((start) => (
        <PlannedRow key={start.gate} heat={heat} start={start} />
      ))}
    </ul>
  );
}
