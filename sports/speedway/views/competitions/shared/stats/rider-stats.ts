import type { Venue } from "@/components/toggle/venue-toggle";
import type { RiderTelemetry } from "@/sports/speedway/types/league";

/** Anything that carries season telemetry: overall plus home and away (league rider, roster rider with stats). */
export type RiderStatsLike = RiderTelemetry & { home: RiderTelemetry; away: RiderTelemetry };

/** Telemetry of a rider for the selected venue filter (All / Home / Away). */
export function getRiderStats(rider: RiderStatsLike, venue: Venue): RiderTelemetry {
  return venue === "home" ? rider.home : venue === "away" ? rider.away : rider;
}
