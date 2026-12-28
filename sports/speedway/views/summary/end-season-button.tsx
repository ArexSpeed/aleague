"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { endSeason } from "@/sports/speedway/sim/season-end/actions";

export function EndSeasonButton({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await endSeason();
      if (result.ok) setOpen(false);
      else setError(result.error);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>End season</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>End {label}?</DialogTitle>
          <DialogDescription>
            Results are added to History and the season is closed: no more simulation or rider
            edits.
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-brand text-sm font-semibold">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {pending ? "Saving…" : "End season"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
