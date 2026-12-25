import type { ReactNode } from "react";

import { isOwner } from "@/lib/auth/owner";
import { OwnerProvider } from "./owner-context";

/** Reads the session (runtime data, so render it inside <Suspense>) and shares "is owner" with client components. */
export async function OwnerScope({ children }: { children: ReactNode }) {
  return <OwnerProvider isOwner={await isOwner()}>{children}</OwnerProvider>;
}