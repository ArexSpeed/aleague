"use client";

import { createContext, useContext, type ReactNode } from "react";

const SimAccessContext = createContext(false);

/**
 * Server components decide with canSimulate(); client components below read the answer here.
 * Without a provider nobody may simulate (the safe default).
 */
export function SimAccessProvider({
  canSimulate,
  children,
}: {
  canSimulate: boolean;
  children: ReactNode;
}) {
  return <SimAccessContext value={canSimulate}>{children}</SimAccessContext>;
}

export const useCanSimulate = () => useContext(SimAccessContext);
