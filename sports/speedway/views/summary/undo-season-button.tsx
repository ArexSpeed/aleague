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
import { undoSeasonStart } from "@/sports/speedway/sim/season-change/actions";

export function UndoSeasonButton({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await undoSeasonStart();
      if (result.ok) setOpen(false);
      else setError(result.error);
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>Undo season start</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Undo {label}?</DialogTitle>
          <DialogDescription>
            {label} is deleted with its rider edits, transfers and squads. The previous season is
            shown again, and you can start {label} once more.
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-brand text-sm font-semibold">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={pending}>
            {pending ? "Deleting…" : "Undo season start"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
