import { connection } from "next/server";
import type { ComponentType } from "react";

import { ensureRiders } from "@/sports/speedway/sim/results-store";

/**
 * Loads the saved rider edits (Teams > Riders) before a page renders, so the page never reads
 * riders.json skills that were changed since. The same load runs inside every results read
 * (results-store.ts) and server action; React `cache` makes it one query per request.
 */
export function withLiveRiders<P extends object>(View: ComponentType<P>): ComponentType<P> {
  async function WithLiveRiders(props: P) {
    await connection();
    await ensureRiders();
    return <View {...props} />;
  }
  // An async server component; ComponentType does not model that.
  return WithLiveRiders as unknown as ComponentType<P>;
}
