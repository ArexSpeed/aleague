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
import { startNewSeason } from "@/sports/speedway/sim/season-change/actions";

export function StartSeasonButton({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await startNewSeason();
      if (result.ok) setOpen(false);
      else setError(result.error);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>Start new season</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start {label}?</DialogTitle>
          <DialogDescription>
            The season is saved as shown in the preview and becomes the current one. It can be
            undone only until the first result.
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-brand text-sm font-semibold">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {pending ? "Starting…" : "Start new season"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
