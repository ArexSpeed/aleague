"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { EventGateChangeView } from "@/sports/speedway/api/team-event-match";

type Kind = "normal" | "tactic";

const KINDS: { id: Kind; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "tactic", label: "Tactic" },
];

type Props = {
  matchId: string;
  heat: number;
  change: EventGateChangeView;
  action: (
    fixtureId: string,
    heat: number,
    gate: number,
    riderId: string | null,
    kind: Kind,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

/**
 * Substitution of one gate of a heat that has not been ridden. `Normal / Tactic` switch: a kind with no
 * allowed rider is disabled and says why. Riders that are not allowed stay in the list, disabled, with the reason.
 */
export function GateSubstitution({ matchId, heat, change, action }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>(change.current?.kind ?? "normal");
  const [pending, startTransition] = useTransition();

  const run = (riderId: string | null, as: Kind) =>
    startTransition(async () => {
      const result = await action(matchId, heat, change.gate, riderId, as);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
    });

  const kinds = KINDS.map((item) => {
    const choices = change.choices.filter((choice) => choice.kind === item.id);
    const enabled = choices.some((choice) => choice.allowed);
    return {
      ...item,
      choices,
      enabled,
      hint: enabled ? null : (choices[0]?.hint ?? "Not available"),
    };
  });
  const active = kinds.find((item) => item.id === kind)!;

  return (
    <div className="mt-1.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="bg-fg/5 text-fg-muted hover:text-fg rounded-lg px-2.5 py-1 text-[11px] font-black transition-colors"
        >
          {open ? "Close" : change.current ? "Change substitute" : "Substitute"}
        </button>
        {change.current ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(null, change.current!.kind)}
            className="text-fg-faint hover:text-fg text-[11px] font-bold transition-colors disabled:opacity-50"
          >
            Take back
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="border-line mt-2 space-y-2 rounded-xl border p-2">
          <p className="text-fg-faint text-[11px] font-semibold">Instead of {change.plannedName}</p>
          <div role="group" aria-label="Kind of substitution" className="grid grid-cols-2 gap-1.5">
            {kinds.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={!item.enabled}
                aria-pressed={kind === item.id}
                title={item.hint ?? undefined}
                onClick={() => setKind(item.id)}
                className={cn(
                  "rounded-lg px-2 py-1.5 text-xs font-black transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  kind === item.id && item.enabled
                    ? "bg-brand text-brand-foreground"
                    : "bg-fg/5 text-fg-muted enabled:hover:text-fg",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          {active.hint ? (
            <p className="text-fg-faint text-[11px] font-semibold">{active.hint}</p>
          ) : null}

          <ul className="space-y-1">
            {active.choices.map((choice) => (
              <li key={choice.riderId}>
                <button
                  type="button"
                  disabled={!choice.allowed || pending}
                  title={choice.hint ?? undefined}
                  onClick={() => run(choice.riderId, choice.kind)}
                  className={cn(
                    "flex w-full flex-col rounded-lg border px-2.5 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    change.current?.riderId === choice.riderId ? "border-brand" : "border-line",
                    "enabled:hover:bg-surface-hover",
                  )}
                >
                  <span className="text-fg text-xs font-black">
                    #{choice.number} {choice.firstName} {choice.lastName}
                  </span>
                  {choice.hint ? (
                    <span className="text-fg-faint text-[11px] font-semibold">{choice.hint}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
