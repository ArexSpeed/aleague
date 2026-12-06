"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { saveRiderRatingsAction } from "@/sports/speedway/sim/actions";
import type { MatchRider } from "@/sports/speedway/types/match";
import {
  RATING_FIELDS,
  RATING_MAX,
  RATING_MIN,
  riderRatingsSchema,
  type RatingKey,
} from "@/sports/speedway/types/rider-ratings";

type Props = {
  fixtureId: string;
  /** The rider being edited. null = the dialog is closed. */
  rider: MatchRider | null;
  onClose: () => void;
};

/** Test tool: sets the skills and the form of one rider for this match. */
export function EditRatingsDialog({ fixtureId, rider, onClose }: Props) {
  return (
    <Dialog open={rider !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {rider ? (
          <RatingsForm key={rider.id} fixtureId={fixtureId} rider={rider} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const initialValues = ({ skills, form }: MatchRider): Record<RatingKey, string> => ({
  strength: String(skills.strength),
  technique: String(skills.technique),
  fighting: String(skills.fighting),
  reflex: String(skills.reflex),
  condition: String(skills.condition),
  form: String(form),
});

function RatingsForm({
  fixtureId,
  rider,
  onClose,
}: {
  fixtureId: string;
  rider: MatchRider;
  onClose: () => void;
}) {
  const [values, setValues] = useState(() => initialValues(rider));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const parsed = riderRatingsSchema.safeParse(
      Object.fromEntries(RATING_FIELDS.map(({ key }) => [key, Number(values[key])])),
    );
    if (!parsed.success) {
      setError(`Every value must be a whole number from ${RATING_MIN} to ${RATING_MAX}`);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveRiderRatingsAction(fixtureId, rider.id, parsed.data);
        if (result.ok) onClose();
        else toast.error(result.error);
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : "Could not save the skills");
      }
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Edit skills · {rider.firstName} {rider.lastName}
        </DialogTitle>
        <DialogDescription>
          Applies to this match only. Heats already ridden stay as they are.
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {RATING_FIELDS.map(({ key, label, name }) => (
          <label key={key} className="flex flex-col gap-1 text-xs font-black text-fg-muted uppercase">
            <span title={name}>{label}</span>
            <Input
              type="number"
              inputMode="numeric"
              min={RATING_MIN}
              max={RATING_MAX}
              value={values[key]}
              onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
            />
          </label>
        ))}
      </div>

      {error ? (
        <p role="alert" className="text-xs font-semibold text-loss">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
