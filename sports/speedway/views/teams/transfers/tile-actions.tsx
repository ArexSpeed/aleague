"use client";

import { Plus } from "lucide-react";
import type { ReactNode } from "react";

import { useIsOwner } from "@/components/auth/owner-context";
import { cn } from "@/lib/utils";
import type { RosterRider } from "@/sports/speedway/types/roster";
import { useRosterEditor } from "../roster-editor";

const BUTTON =
  "focus-visible:ring-brand hover:bg-surface-hover w-full cursor-pointer text-left outline-none focus-visible:ring-2";

/** A rider row of a club tile; for the owner it opens the same Edit drawer as Teams > Riders. */
export function EditRiderRow({
  rider,
  className,
  children,
}: {
  rider: RosterRider;
  className: string;
  children: ReactNode;
}) {
  const { openEdit } = useRosterEditor();
  if (!useIsOwner()) return <div className={className}>{children}</div>;

  return (
    <button type="button" onClick={() => openEdit(rider)} className={cn(className, BUTTON)}>
      {children}
    </button>
  );
}

/** A "Missing …" row; for the owner it opens Add rider with this club preselected. */
export function AddRiderRow({
  clubId,
  className,
  children,
}: {
  clubId: string;
  className: string;
  children: ReactNode;
}) {
  const { openAdd } = useRosterEditor();
  if (!useIsOwner()) return <div className={className}>{children}</div>;

  return (
    <button type="button" onClick={() => openAdd(clubId)} className={cn(className, BUTTON)}>
      {children}
      <Plus className="ml-auto size-3.5 shrink-0" aria-hidden />
    </button>
  );
}
