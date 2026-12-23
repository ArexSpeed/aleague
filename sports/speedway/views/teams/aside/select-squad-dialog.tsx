"use client";

import { Check } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useIsOwner } from "@/components/auth/owner-context";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SquadRiderView } from "@/sports/speedway/api/national-squad";
import { saveNationalSquadAction } from "@/sports/speedway/sim/national-squad-actions";
import type { SquadKind } from "@/sports/speedway/types/national-squad";

type Props = {
  nationCode: string;
  nationName: string;
  kind: SquadKind;
  /** Passed in (not imported): the rules module carries the whole season data, too big for the browser. */
  squadSize: number;
  candidates: SquadRiderView[];
  currentIds: string[];
  autoIds: string[];
};

/** Select squad: pick exactly `squadSize` riders of the nation. The selection is local state until Save. */
export function SelectSquadDialog({
  nationCode,
  nationName,
  kind,
  squadSize,
  candidates,
  currentIds,
  autoIds,
}: Props) {
  const isOwner = useIsOwner();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(currentIds);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const kindLabel = kind === "junior" ? "Junior" : "Open";
  const full = selected.length >= squadSize;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return candidates;
    return candidates.filter((rider) =>
      `${rider.name} ${rider.club}`.toLowerCase().includes(needle),
    );
  }, [candidates, query]);

  function handleOpenChange(next: boolean) {
    if (!next && pending) return;
    if (next) {
      setSelected(currentIds);
      setQuery("");
      setError(null);
    }
    setOpen(next);
  }

  function toggle(id: string) {
    setError(null);
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length >= squadSize
          ? current
          : [...current, id],
    );
  }

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveNationalSquadAction(nationCode, kind, selected);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setOpen(false);
        toast.success(`Squad saved: ${nationName} (${kindLabel})`);
      } catch {
        setError("Could not save the squad");
      }
    });
  }

  if (!isOwner) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={<Button size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90" />}
      >
        Select squad
      </DialogTrigger>

      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div className="border-line space-y-3 border-b p-4 pr-12">
          <div className="flex items-center gap-2">
            <DialogTitle className="min-w-0 truncate text-base font-black">
              Select squad: {nationName} ({kindLabel})
            </DialogTitle>
            <span
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 text-xs font-black",
                selected.length === squadSize
                  ? "bg-brand text-brand-foreground"
                  : "bg-fg/5 text-fg-muted",
              )}
              aria-live="polite"
            >
              {selected.length}/{squadSize}
            </span>
          </div>
          <DialogDescription className="sr-only">
            Pick exactly {squadSize} riders of {nationName}.
          </DialogDescription>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search riders"
            aria-label="Search riders"
          />
        </div>

        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {visible.length === 0 ? (
            <li className="text-fg-faint py-4 text-center text-sm font-semibold">
              No riders found
            </li>
          ) : null}
          {visible.map((rider) => {
            const isSelected = selected.includes(rider.id);
            return (
              <li key={rider.id}>
                <button
                  type="button"
                  onClick={() => toggle(rider.id)}
                  aria-pressed={isSelected}
                  disabled={!isSelected && full}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors disabled:opacity-40",
                    isSelected
                      ? "border-brand bg-brand/10"
                      : "border-line bg-surface hover:bg-surface-hover",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-md border",
                      isSelected ? "border-brand bg-brand text-brand-foreground" : "border-line",
                    )}
                  >
                    {isSelected ? <Check className="size-3.5" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="text-fg truncate text-sm font-black uppercase">
                      {rider.name}
                    </span>
                    <span className="text-fg-faint truncate text-[11px] font-semibold">
                      {rider.age} · {rider.role} · {rider.club}
                    </span>
                  </span>
                  <span className="bg-fg/5 text-fg-muted rounded-md px-2 py-1 text-[11px] font-black">
                    OVR {rider.overall.toFixed(1)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="border-line bg-surface space-y-2 border-t p-3">
          {error ? (
            <p role="alert" className="text-loss text-xs font-semibold">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => setSelected(autoIds)}
            >
              Auto-pick
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => setSelected(currentIds)}
            >
              Reset
            </Button>
            <div className="ml-auto flex items-center gap-2">
              <DialogClose render={<Button variant="ghost" size="sm" disabled={pending} />}>
                Cancel
              </DialogClose>
              <Button
                size="sm"
                className="bg-brand text-brand-foreground hover:bg-brand/90"
                disabled={selected.length !== squadSize || pending}
                onClick={save}
              >
                {pending ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
