"use client";

import { EllipsisVertical, Pencil, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RosterRider } from "@/sports/speedway/types/roster";
import { useIsOwner } from "@/components/auth/owner-context";
import { useRosterEditor } from "./roster-editor";

/** The "more" (three vertical dots) button of a row. For now one option: Edit. */
export function RiderMoreMenu({ rider }: { rider: RosterRider }) {
  const { openEdit } = useRosterEditor();
  const isOwner = useIsOwner();
  if (!isOwner) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`More options: ${rider.firstName} ${rider.lastName}`}
        className="text-fg-muted hover:bg-surface-hover hover:text-fg focus-visible:ring-brand data-popup-open:bg-surface-hover data-popup-open:text-fg flex size-6 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 sm:size-7"
      >
        <EllipsisVertical className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-28">
        <DropdownMenuItem onClick={() => openEdit(rider)}>
          <Pencil aria-hidden />
          Edit
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Bottom of the list: opens the drawer for a new rider. */
export function AddRiderButton() {
  const { openAdd } = useRosterEditor();
  const isOwner = useIsOwner();
  if (!isOwner) return null;

  return (
    <button
      type="button"
      onClick={() => openAdd()}
      className="border-line text-fg-muted hover:bg-surface-hover hover:text-fg focus-visible:ring-brand mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed text-sm font-bold transition-colors outline-none focus-visible:ring-2"
    >
      <Plus className="size-4" aria-hidden />
      Add rider
    </button>
  );
}
