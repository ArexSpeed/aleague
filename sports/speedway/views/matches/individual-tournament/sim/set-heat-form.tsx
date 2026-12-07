"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { HelmetDot } from "../../match/shared/helmet";
import type { Helmet } from "@/sports/speedway/types/match";

type Start = { gate: number; label: string; helmet: Helmet; name: string };

/** Set: choose the finishing position of every gate by hand, then save. Points follow the format (3-2-1-0). */
export function SetIndividualHeatForm({
  fixtureId,
  action,
  starts,
  heatPoints,
}: {
  fixtureId: string;
  action: (
    fixtureId: string,
    positions: number[],
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  starts: Start[];
  heatPoints: number[];
}) {
  const [open, setOpen] = useState(false);
  const [positions, setPositions] = useState([1, 2, 3, 4]);
  const [pending, startTransition] = useTransition();

  const valid = [1, 2, 3, 4].every((place) => positions.includes(place));

  function save() {
    startTransition(async () => {
      const result = await action(fixtureId, positions);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      setPositions([1, 2, 3, 4]);
    });
  }

  return (
    <div className="basis-full">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "rounded-lg px-3 py-1.5 text-xs font-black transition-colors",
          open ? "bg-fg/10 text-fg" : "bg-fg/5 text-fg-muted hover:text-fg",
        )}
      >
        Set
      </button>

      {open ? (
        <div className="mt-2 space-y-1.5 rounded-xl border border-line p-2.5">
          {starts.map((start) => (
            <label key={start.gate} className="flex items-center gap-2 text-xs">
              <HelmetDot helmet={start.helmet} className="size-3.5" />
              <span className="min-w-0 flex-1 truncate font-bold text-fg">
                {start.label}: {start.name}
              </span>
              <span className="w-8 text-right font-mono text-fg-faint">
                {valid ? `${heatPoints[positions[start.gate - 1]! - 1]} pts` : ""}
              </span>
              <select
                value={positions[start.gate - 1]}
                onChange={(event) =>
                  setPositions((current) =>
                    current.map((place, i) => (i === start.gate - 1 ? Number(event.target.value) : place)),
                  )
                }
                className="rounded-md border border-line bg-surface px-1.5 py-1 font-black text-fg"
              >
                {[1, 2, 3, 4].map((place) => (
                  <option key={place} value={place}>
                    {place}.
                  </option>
                ))}
              </select>
            </label>
          ))}

          <div className="flex items-center justify-between pt-1">
            <span className={cn("text-xs font-black", valid ? "text-fg" : "text-loss")}>
              {valid ? "Positions are set" : "Each position once"}
            </span>
            <button
              type="button"
              disabled={!valid || pending}
              onClick={save}
              className="rounded-lg bg-brand px-3 py-1.5 text-xs font-black text-brand-foreground disabled:opacity-40"
            >
              Save result
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}