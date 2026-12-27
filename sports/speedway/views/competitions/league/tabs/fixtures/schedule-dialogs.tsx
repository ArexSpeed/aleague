"use client";

import { useActionState, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  setKickoffAction,
  setLeagueStartAction,
  setModeAction,
  type ScheduleResult,
  type ScheduleTarget,
} from "@/sports/speedway/sim/live/actions";
import type { MatchMode } from "@/sports/speedway/types/schedule";

const TRIGGER =
  "bg-fg/5 text-fg-muted hover:text-fg rounded-lg px-3 py-1.5 text-xs font-black transition-colors";
const PRIMARY =
  "bg-brand text-brand-foreground hover:bg-brand/90 rounded-lg px-3 py-2 text-xs font-black disabled:opacity-40";
const SELECT = "border-input h-8 rounded-lg border bg-transparent px-2 text-sm";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-bold">
      {label}
      {children}
    </label>
  );
}

function Result({ state }: { state: ScheduleResult | null }) {
  if (!state) return null;
  return state.ok ? (
    <p role="status" className="text-xs font-semibold">
      {state.message}
    </p>
  ) : (
    <p role="alert" className="text-loss text-xs font-semibold">
      {state.error}
    </p>
  );
}

function ScheduleDialog({
  trigger,
  title,
  description,
  children,
}: {
  trigger: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger className={TRIGGER}>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function StartForm() {
  const [state, action, pending] = useActionState(setLeagueStartAction, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <Field label="First round date">
        <Input type="date" name="date" required />
      </Field>
      <Field label="Time (Warsaw)">
        <Input type="time" name="time" defaultValue="16:30" required />
      </Field>
      <Field label="Round every">
        <Input type="number" name="every" min={1} defaultValue={7} required />
      </Field>
      <Field label="Unit">
        <select name="unit" defaultValue="days" className={SELECT}>
          <option value="minutes">minutes</option>
          <option value="hours">hours</option>
          <option value="days">days</option>
        </select>
      </Field>
      <Field label="Mode">
        <select name="mode" defaultValue="manual" className={SELECT}>
          <option value="manual">Simulate</option>
          <option value="auto">Auto</option>
        </select>
      </Field>
      <label className="flex items-end gap-2 pb-2 text-xs font-bold">
        <input type="checkbox" name="spread" />
        Spread kickoffs
      </label>
      <button type="submit" disabled={pending} className={`${PRIMARY} col-span-2`}>
        {pending ? "Saving…" : "Schedule all leagues"}
      </button>
      <div className="col-span-2">
        <Result state={state} />
      </div>
    </form>
  );
}

/** Start of the whole league: every unplayed match of all leagues gets a kickoff. */
export function LeagueStartDialog() {
  return (
    <ScheduleDialog
      trigger="League start"
      title="League start"
      description="Sets every unplayed match of all leagues. Earlier changes of single matches are overwritten."
    >
      <StartForm />
    </ScheduleDialog>
  );
}

function ModeButton({ target, mode }: { target: ScheduleTarget; mode: MatchMode }) {
  const [state, action, pending] = useActionState<ScheduleResult | null>(
    () => setModeAction(target, mode),
    null,
  );
  return (
    <form action={action} className="flex flex-col gap-1">
      <button type="submit" disabled={pending} className={TRIGGER}>
        {mode === "auto" ? "Auto" : "Simulate"}
      </button>
      <Result state={state} />
    </form>
  );
}

function KickoffForm({
  target,
  date,
  time,
}: {
  target: ScheduleTarget;
  date: string;
  time: string;
}) {
  const [state, action, pending] = useActionState(setKickoffAction.bind(null, target), null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <Field label="Date">
        <Input type="date" name="date" defaultValue={date} required />
      </Field>
      <Field label="Time (Warsaw)">
        <Input type="time" name="time" defaultValue={time} required />
      </Field>
      {"matchday" in target ? (
        <Field label="Minutes between matches">
          <Input type="number" name="gap" min={0} defaultValue={0} />
        </Field>
      ) : null}
      <button type="submit" disabled={pending} className={`${PRIMARY} col-span-2`}>
        {pending ? "Saving…" : "Save kickoff"}
      </button>
      <div className="col-span-2">
        <Result state={state} />
      </div>
    </form>
  );
}

/** Kickoff and Auto / Simulate of one match or one round. */
export function KickoffDialog({
  target,
  title,
  trigger,
  date,
  time,
}: {
  target: ScheduleTarget;
  title: string;
  trigger: string;
  date: string;
  time: string;
}) {
  return (
    <ScheduleDialog
      trigger={trigger}
      title={title}
      description="Auto: heats run by themselves, one a minute. Simulate: you use the buttons."
    >
      <KickoffForm target={target} date={date} time={time} />
      <div className="flex gap-3">
        <ModeButton target={target} mode="auto" />
        <ModeButton target={target} mode="manual" />
      </div>
    </ScheduleDialog>
  );
}