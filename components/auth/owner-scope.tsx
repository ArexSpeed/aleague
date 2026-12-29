import type { ReactNode } from "react";

import { OwnerProvider } from "./owner-context";

/** Shares the server-verified owner/edit status with client components. */
export function OwnerScope({
  isOwner,
  children,
}: {
  isOwner: boolean;
  children: ReactNode;
}) {
  return <OwnerProvider isOwner={isOwner}>{children}</OwnerProvider>;
}