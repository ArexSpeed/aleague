"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import type { RosterRider } from "@/sports/speedway/types/roster";
import { RiderDrawer } from "./rider-drawer";

export type ClubOption = { id: string; label: string };
export type NationOption = { code: string; name: string };

export type EditorTarget = { mode: "edit"; rider: RosterRider } | { mode: "add"; clubId?: string };

type RosterEditorContextValue = {
  openEdit: (rider: RosterRider) => void;
  /** `clubId` preselects a club other than the default one of the list. */
  openAdd: (clubId?: string) => void;
};

const RosterEditorContext = createContext<RosterEditorContextValue | null>(null);

export function useRosterEditor(): RosterEditorContextValue {
  const value = useContext(RosterEditorContext);
  if (!value) throw new Error("useRosterEditor must be used inside RosterEditorProvider");
  return value;
}

type ProviderProps = {
  /** Clubs for the Club / Transfer selects (passed once, not per row). */
  clubs: ClubOption[];
  nations: NationOption[];
  /** Club preselected in Add rider ("" = free agent). */
  defaultClubId: string;
  children: ReactNode;
};

/** One drawer for the whole list: the rows only say which rider to open. */
export function RosterEditorProvider({ clubs, nations, defaultClubId, children }: ProviderProps) {
  const [target, setTarget] = useState<EditorTarget | null>(null);

  const value = useMemo<RosterEditorContextValue>(
    () => ({
      openEdit: (rider) => setTarget({ mode: "edit", rider }),
      openAdd: (clubId) => setTarget({ mode: "add", clubId }),
    }),
    [],
  );

  return (
    <RosterEditorContext.Provider value={value}>
      {children}
      {target ? (
        <RiderDrawer
          // A fresh form for every opened rider.
          key={target.mode === "edit" ? target.rider.id : `add-${target.clubId ?? ""}`}
          target={target}
          clubs={clubs}
          nations={nations}
          defaultClubId={defaultClubId}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </RosterEditorContext.Provider>
  );
}
