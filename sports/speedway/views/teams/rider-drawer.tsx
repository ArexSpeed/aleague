"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { saveRosterRiderAction } from "@/sports/speedway/sim/roster-actions";
import { SKILL_FIELDS } from "@/sports/speedway/types/rider-ratings";
import { FREE_AGENTS_ID } from "@/sports/speedway/types/roster";
import {
  RATING_MAX,
  RATING_MIN,
  RIDER_AGE_MAX,
  RIDER_AGE_MIN,
  RIDER_NAME_MAX,
} from "@/sports/speedway/types/roster-edit";
import type { ClubOption, EditorTarget, NationOption } from "./roster-editor";

type OptionSelectProps = {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

/** Select with a visible label of the chosen option (Base UI shows the raw value otherwise). */
function OptionSelect({ label, value, options, onChange, placeholder, disabled }: OptionSelectProps) {
  const selected = options.find((option) => option.value === value);

  return (
    <Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled}>
      <SelectTrigger aria-label={label} className="h-9 w-full text-sm">
        <SelectValue>
          {selected?.label ?? <span className="text-muted-foreground">{placeholder}</span>}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start" className="max-h-72">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-bold text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

type RiderDrawerProps = {
  target: EditorTarget;
  clubs: ClubOption[];
  nations: NationOption[];
  defaultClubId: string;
  onClose: () => void;
};

/** Edit rider (data, skills, optional transfer) or Add rider. Nothing is saved until Save. */
export function RiderDrawer({ target, clubs, nations, defaultClubId, onClose }: RiderDrawerProps) {
  const rider = target.mode === "edit" ? target.rider : null;
  const currentClub = rider ? rider.clubId || FREE_AGENTS_ID : null;

  const [firstName, setFirstName] = useState(rider?.firstName ?? "");
  const [lastName, setLastName] = useState(rider?.lastName ?? "");
  const [age, setAge] = useState(rider ? String(rider.age) : "");
  const [nation, setNation] = useState(rider?.nation ?? "");
  const [skills, setSkills] = useState<Record<string, string>>(
    Object.fromEntries(SKILL_FIELDS.map((field) => [field.key, rider ? String(rider.skills[field.key]) : ""])),
  );
  const [club, setClub] = useState(
    (target.mode === "add" ? target.clubId : undefined) || defaultClubId || FREE_AGENTS_ID,
  );
  const [transferOn, setTransferOn] = useState(false);
  const [transferTo, setTransferTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const clubOptions = [
    { value: FREE_AGENTS_ID, label: "Free Agents" },
    ...clubs.map((item) => ({ value: item.id, label: item.label })),
  ];
  const nationOptions = nations.map((item) => ({ value: item.code, label: item.name }));

  function save() {
    setError(null);
    const skillValues = Object.fromEntries(
      SKILL_FIELDS.map((field) => [field.key, Number(skills[field.key])]),
    );
    if (age.trim() === "" || SKILL_FIELDS.some((field) => skills[field.key]!.trim() === "")) {
      setError("Fill in age and all skills");
      return;
    }
    if (transferOn && !transferTo) {
      setError("Choose the club to transfer the rider to");
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveRosterRiderAction({
          riderId: rider?.id ?? null,
          firstName,
          lastName,
          age: Number(age),
          nation,
          skills: skillValues,
          clubId: club,
          transfer: transferOn && currentClub ? { from: currentClub, to: transferTo } : null,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        toast.success(rider ? `Rider saved: ${firstName} ${lastName}` : `Rider added: ${firstName} ${lastName}`);
        onClose();
      } catch {
        setError("Could not save the rider, try again");
      }
    });
  }

  return (
    <Sheet open onOpenChange={(open) => !open && !pending && onClose()}>
      <SheetContent side="right" className="sm:max-w-md" showCloseButton={!pending}>
        <SheetHeader>
          <SheetTitle>{rider ? "Edit rider" : "Add rider"}</SheetTitle>
          <SheetDescription>
            {rider
              ? `${rider.firstName} ${rider.lastName}`
              : "Create a new rider in the current season."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name">
              <Input value={firstName} maxLength={RIDER_NAME_MAX} onChange={(e) => setFirstName(e.target.value)} />
            </Field>
            <Field label="Last name">
              <Input value={lastName} maxLength={RIDER_NAME_MAX} onChange={(e) => setLastName(e.target.value)} />
            </Field>
            <Field label="Age">
              <Input
                type="number"
                inputMode="numeric"
                min={RIDER_AGE_MIN}
                max={RIDER_AGE_MAX}
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </Field>
            <div className="flex min-w-0 flex-col gap-1 text-xs font-bold text-muted-foreground">
              Nation
              <OptionSelect
                label="Nation"
                value={nation}
                options={nationOptions}
                onChange={setNation}
                placeholder="Select nation"
              />
            </div>
          </div>

          {rider ? null : (
            <div className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">
              Club
              <OptionSelect label="Club" value={club} options={clubOptions} onChange={setClub} />
            </div>
          )}

          <section>
            <h3 className="mb-2 text-[10px] font-black tracking-wider text-brand uppercase">Skills</h3>
            <div className="grid grid-cols-5 gap-2">
              {SKILL_FIELDS.map((field) => (
                <Field key={field.key} label={`${field.label} · ${field.name}`}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={RATING_MIN}
                    max={RATING_MAX}
                    value={skills[field.key]}
                    onChange={(e) => setSkills((current) => ({ ...current, [field.key]: e.target.value }))}
                    className="px-1.5 text-center"
                  />
                </Field>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {RATING_MIN}-{RATING_MAX}
            </p>
          </section>

          {rider && currentClub ? (
            <section className="rounded-xl border border-border p-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={transferOn}
                  onChange={(e) => {
                    setTransferOn(e.target.checked);
                    setTransferTo("");
                  }}
                  className="size-4 accent-brand"
                />
                Transfer
              </label>
              {transferOn ? (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="flex min-w-0 flex-col gap-1 text-xs font-bold text-muted-foreground">
                    From
                    <OptionSelect label="Current club" value={currentClub} options={clubOptions} onChange={() => {}} disabled />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 text-xs font-bold text-muted-foreground">
                    To
                    <OptionSelect
                      label="New club"
                      value={transferTo}
                      options={clubOptions.filter((option) => option.value !== currentClub)}
                      onChange={setTransferTo}
                      placeholder="Select club"
                    />
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <SheetFooter className="flex-row justify-end border-t border-border">
          <Button variant="ghost" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}