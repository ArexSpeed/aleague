"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { EventSquadView } from "@/sports/speedway/api/team-event-match";

type Seat = EventSquadView["riders"][number];

/**
 * Lineup of one team: a row per seat (starters, then the reserve). While `editable`, a row opens a bottom
 * sheet with the riders of the nation: a rider from the squad swaps numbers, one from outside takes the seat.
 */
export function TeamLineup({
  matchId,
  squad,
  editable,
  action,
}: {
  matchId: string;
  squad: EventSquadView;
  editable: boolean;
  action: (
    fixtureId: string,
    team: number,
    slot: number,
    riderId: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [seat, setSeat] = useState<Seat | null>(null);
  const [pending, startTransition] = useTransition();
  const seatOf = new Map(squad.riders.map((rider) => [rider.riderId, rider]));

  function pick(riderId: string) {
    if (!seat) return;
    if (riderId === seat.riderId) {
      setSeat(null);
      return;
    }
    startTransition(async () => {
      const result = await action(matchId, squad.team.index, seat.slot, riderId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSeat(null);
    });
  }

  return (
    <>
      <ul className="divide-line divide-y">
        {squad.riders.map((rider) => (
          <li key={rider.slot} className="flex items-center gap-3 py-2">
            <span className="bg-fg/5 text-fg grid size-8 shrink-0 place-items-center rounded-lg text-sm font-black">
              {rider.number}
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-fg truncate text-sm font-black uppercase">
                {rider.firstName} {rider.lastName}
              </span>
              <span className="text-fg-faint text-[11px] font-semibold">
                {rider.reserve ? "Reserve" : `Rider ${rider.slot}`} · {rider.age} y/o
              </span>
            </span>
            <span className="bg-fg/5 text-fg-muted rounded-md px-2 py-1 text-[11px] font-black">
              OVR {rider.overall}
            </span>
            {editable ? (
              <button
                type="button"
                onClick={() => setSeat(rider)}
                className="bg-fg/5 text-fg-muted hover:text-fg rounded-lg px-3 py-1.5 text-xs font-black transition-colors"
              >
                Change
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      <Sheet open={seat !== null} onOpenChange={(open) => !open && setSeat(null)}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full gap-0 rounded-t-3xl p-0 sm:max-w-lg"
        >
          <SheetHeader className="border-line border-b p-4 pr-14">
            <SheetTitle className="text-base font-black tracking-wide uppercase">
              Change rider · #{seat?.number}
            </SheetTitle>
            <SheetDescription className="text-xs font-semibold">
              {squad.team.name} · {seat?.reserve ? "reserve" : `rider ${seat?.slot}`}. A rider from
              the squad swaps numbers, any other takes the seat.
            </SheetDescription>
          </SheetHeader>

          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
            {squad.candidates.map((rider) => {
              const current = rider.id === seat?.riderId;
              const inSquad = seatOf.get(rider.id);
              return (
                <li key={rider.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => pick(rider.id)}
                    className={cn(
                      "bg-surface hover:bg-surface-hover flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors disabled:opacity-50",
                      current ? "border-brand" : "border-line",
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="text-fg truncate text-sm font-black uppercase">
                        {rider.firstName} {rider.lastName}
                      </span>
                      <span className="text-fg-faint truncate text-[11px] font-semibold">
                        {current
                          ? "On this seat"
                          : inSquad
                            ? `In the squad · swaps with #${inSquad.number}`
                            : `Takes the seat of ${seat?.lastName}`}
                        {` · ${rider.age} y/o`}
                      </span>
                    </span>
                    <span className="bg-fg/5 text-fg-muted rounded-md px-2 py-1 text-[11px] font-black">
                      OVR {rider.overall}
                    </span>
                    {current ? <Check className="text-brand size-4" aria-hidden /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
