"use client";

import { createContext, useContext, type ReactNode } from "react";

const OwnerContext = createContext(false);

/**
 * Who is looking: the server decides (isOwner() in lib/auth/owner.ts), client components read it here.
 * Only for showing or hiding controls. The real check is requireOwner() in every server action.
 * Without a provider nobody is the owner (the safe default).
 */
export function OwnerProvider({ isOwner, children }: { isOwner: boolean; children: ReactNode }) {
  return <OwnerContext value={isOwner}>{children}</OwnerContext>;
}

export const useIsOwner = () => useContext(OwnerContext);