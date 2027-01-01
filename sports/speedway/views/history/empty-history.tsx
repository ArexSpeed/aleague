import type { ReactNode } from "react";

export function EmptyHistory({ children }: { children: ReactNode }) {
  return <p className="text-fg-faint py-12 text-center text-sm font-semibold">{children}</p>;
}
