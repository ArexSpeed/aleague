"use client";

import { Check, Pencil } from "lucide-react";
import { useState } from "react";

import { SkillBadge } from "@/components/data/skill-badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  heatKey,
  squadKey,
  useLineupStore,
  type ChangeKind,
} from "@/sports/speedway/stores/match-lineup";
import { isJuniorRider, isJuniorSlot } from "@/sports/speedway/sim/lineup-draft";
import type { Match, MatchRider, Side } from "@/sports/speedway/types/match";
import { SKILL_FIELDS } from "@/sports/speedway/types/rider-ratings";
import { HELMETS } from "../shared/helmet";
import { EditRatingsDialog } from "./edit-ratings-dialog";
import type { Slot } from "./lineup-provider";

const KINDS: { id: ChangeKind; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "tactic", label: "Tactic (reserve)" },
];

const CLASSIC_RULES: Match["rules"] = { juniors: "slots", normalSubstituteSlots: [6, 7, 8], tacticalSlots: null };

/** Skill value from which a rating is highlighted. */
const HIGH_SKILL = 85;

type Props = {
  matchId: string;
  teams: Record<Side, { name: string; subName: string }>;
  roster: Record<Side, MatchRider[]>;
  rules?: Match["rules"];
  /** Test tool: shows the pencil that edits the skills of a rider. */
  canEditRatings?: boolean;
  slot: Slot | null;
  onClose: () => void;
};

/** Bottom sheet: pick a rider from the club roster for a squad slot or a single heat start. */
export function ChangeRiderSheet({
  matchId,
  teams,
  roster,
  rules = CLASSIC_RULES,
  canEditRatings = false,
  slot,
  onClose,
}: Props) {
  const setSquad = useLineupStore((s) => s.setSquad);
  const setHeat = useLineupStore((s) => s.setHeat);
  const [kind, setKind] = useState<ChangeKind>("normal");
  const [editing, setEditing] = useState<MatchRider | null>(null);

  const team = slot ? teams[slot.side] : null;
  const juniorOnly = slot?.type === "squad" && isJuniorSlot(slot.number - 1, rules.juniors);

  function pick(rider: MatchRider) {
    if (!slot) return;
    if (slot.type === "squad") {
      setSquad(squadKey(matchId, slot.side, slot.number), rider);
    } else {
      setHeat(heatKey(matchId, slot.heat, slot.gate), rider, kind);
    }
    onClose();
  }

  /** Why this rider cannot be picked for the kind of change (null = he can). The server checks the rest. */
  const blockedFor = (rider: MatchRider): string | null => {
    if (slot?.type !== "heat") return null;
    const at = roster[slot.side].findIndex((r) => r.id === rider.id) + 1;
    // The roster starts with the squad in slot order, so the shirt number gives the slot being replaced.
    const target = roster[slot.side].findIndex((r) => r.number === slot.number) + 1;
    const junior = rules.juniorRules;
    if (junior?.slots.includes(target)) {
      if (!junior.slots.includes(at)) return "Only a junior can replace a junior";
      if (kind === "normal" && at !== junior.reserveSlot) return "Normal change: reserve only";
      return null;
    }
    if (kind === "normal") {
      return rules.normalSubstituteSlots.includes(at)
        ? null
        : `Normal change: only slots ${rules.normalSubstituteSlots.join(", ")}`;
    }
    return rules.tacticalSlots === null || rules.tacticalSlots.includes(at)
      ? null
      : `Tactic: only riders 1-${Math.max(...rules.tacticalSlots)}`;
  };

  return (
    <>
      <Sheet open={slot !== null} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full gap-0 rounded-t-3xl p-0 sm:max-w-lg"
        >
          <SheetHeader className="border-b border-line p-4 pr-14">
            <SheetTitle className="text-base font-black tracking-wide uppercase">
              {slot?.type === "heat"
                ? `Change rider · Heat ${slot.heat}`
                : slot
                  ? `Change rider · #${slot.number}`
                  : "Change rider"}
            </SheetTitle>
            <SheetDescription className="text-xs font-semibold">
              {slot?.type === "heat"
                ? `Gate ${slot.gate} (${HELMETS[slot.helmet].label} helmet) · ${team?.name}`
                : `${team?.name ?? ""} ${team?.subName ?? ""} squad`}
            </SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {slot?.type === "heat" ? (
              <div>
                <p className="mb-1.5 text-[11px] font-black tracking-wider text-fg-faint uppercase">
                  Type of change
                </p>
                <div
                  role="group"
                  aria-label="Type of change"
                  className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-control p-1"
                >
                  {KINDS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={kind === item.id}
                      onClick={() => setKind(item.id)}
                      className={cn(
                        "rounded-lg px-3 py-2 text-xs font-black tracking-wide uppercase transition-colors",
                        kind === item.id
                          ? "bg-brand text-brand-foreground shadow-xs"
                          : "text-fg-muted hover:text-fg",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <p className="mb-1.5 text-[11px] font-black tracking-wider text-fg-faint uppercase">
                Pick a rider from the roster
              </p>
              <ul className="space-y-2">
                {(slot ? roster[slot.side] : []).map((rider) => {
                  const current = slot?.currentId === rider.id;
                  const invalidJunior = juniorOnly && !isJuniorRider(rider);
                  const blocked = blockedFor(rider);
                  const disabled = invalidJunior || blocked !== null;
                  return (
                    <li key={rider.id} className="flex items-stretch gap-2">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => pick(rider)}
                        className={cn(
                          "min-w-0 flex-1 rounded-xl border-2 bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40",
                          current ? "border-brand" : "border-line",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fg/5 text-xs font-black text-fg-muted">
                            #{rider.number}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col leading-tight">
                            <span className="truncate text-sm font-black text-fg uppercase">
                              {rider.firstName} {rider.lastName}
                            </span>
                            <span className="truncate text-[11px] font-semibold text-fg-faint">
                              {invalidJunior
                                ? rules.juniors === "only"
                                  ? "Juniors only"
                                  : "Junior slot only"
                                : (blocked ?? rider.role)}
                            </span>
                          </span>
                          <span className="rounded-md bg-fg/5 px-2 py-1 text-[11px] font-black text-fg-muted">
                            AVG {rider.avgHeat.toFixed(2)}
                          </span>
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full",
                              current ? "bg-brand text-brand-foreground" : "bg-fg/5 text-fg-faint",
                            )}
                          >
                            <Check className="size-4" aria-hidden />
                          </span>
                        </span>
                        <RiderRatings rider={rider} />
                      </button>
                      {canEditRatings ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-auto w-9 shrink-0 self-stretch"
                          aria-label={`Edit skills of ${rider.firstName} ${rider.lastName}`}
                          onClick={() => setEditing(rider)}
                        >
                          <Pencil aria-hidden />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      <EditRatingsDialog fixtureId={matchId} rider={editing} onClose={() => setEditing(null)} />
    </>
  );
}

/** S T F R C, the form and what the rider has done in this match: what the coach decides on. */
function RiderRatings({ rider }: { rider: MatchRider }) {
  return (
    <>
      <span className="mt-2 grid grid-cols-5 gap-1">
        {SKILL_FIELDS.map(({ key, label, name }) => (
          <span key={key} className="flex flex-col items-center gap-0.5" title={name}>
            <span className="text-[9px] font-black text-fg-faint">{label}</span>
            <SkillBadge value={rider.skills[key]} highlight={rider.skills[key] >= HIGH_SKILL} />
          </span>
        ))}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-fg-faint">
        <span>Form {rider.form}%</span>
        {rider.matchHeats ? (
          <span>
            This match: {rider.matchPoints ?? 0} pts / {rider.matchHeats}{" "}
            {rider.matchHeats === 1 ? "heat" : "heats"}
          </span>
        ) : null}
      </span>
    </>
  );
}
