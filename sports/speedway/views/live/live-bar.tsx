"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { setCoachAction } from "@/sports/speedway/sim/live/match-actions";

const POLL_MS = 5000;

type Props = {
  matchId: string;
  /** Heats run on the page as it is now. */
  heats: number;
  startsAt: string | null;
  nextHeatAt: string | null;
  /** Owner only. */
  coach: { home: boolean; away: boolean } | null;
};

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
};

/** Countdown of an Auto match. Polls the server and reloads the page when a heat is run. */
export function LiveBar({ matchId, heats, startsAt, nextHeatAt, coach }: Props) {
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  /** Server clock minus this device's clock. */
  const [offset, setOffset] = useState(0);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    const poll = setInterval(async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/live/${encodeURIComponent(matchId)}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const live = await response.json();
        setOffset(Date.parse(live.now) - Date.now());
        setNext(live.nextHeatAt);
        if (live.heats !== heats || live.mode !== "auto") router.refresh();
      } catch {
        // The next poll tries again.
      }
    }, POLL_MS);
    return () => clearInterval(poll);
  }, [matchId, heats, router]);

  const target = heats === 0 ? startsAt : (next ?? nextHeatAt);
  const left = target && now !== null ? Date.parse(target) - (now + offset) : null;

  return (
    <div className="border-line bg-surface mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs font-black">
      <span className="text-brand uppercase">
        {heats > 0 ? "Live · " : ""}
        {left === null
          ? "Auto"
          : left <= 0
            ? "Running heat…"
            : `${heats === 0 ? "Starts in" : "Next heat in"} ${clock(left)}`}
      </span>
      {coach ? (
        <span className="flex gap-2">
          <CoachButton matchId={matchId} side="home" on={coach.home} />
          <CoachButton matchId={matchId} side="away" on={coach.away} />
        </span>
      ) : null}
    </div>
  );
}

function CoachButton({
  matchId,
  side,
  on,
}: {
  matchId: string;
  side: "home" | "away";
  on: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await setCoachAction(matchId, side, !on);
          if (!result.ok) toast.error(result.error);
        })
      }
      className="bg-fg/5 text-fg-muted hover:text-fg rounded-lg px-2.5 py-1.5 disabled:opacity-40"
    >
      {side === "home" ? "Home" : "Away"} Auto coach: {on ? "On" : "Off"}
    </button>
  );
}
