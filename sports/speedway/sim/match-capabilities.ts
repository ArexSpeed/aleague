export type MatchCapabilities = { simulate: boolean; editLineup: boolean };

export const SIM_UNAVAILABLE_ERROR = "Simulation for national teams is not available yet";
export const SIM_UNAVAILABLE_HINT = "Available after the Nation League format";

/** What the test tools may do with a match. National matches are locked until the Nation League format (zadanie 4). */
export function matchCapabilities(fixtureId: string): MatchCapabilities {
  const national = fixtureId.startsWith("nation-");
  return { simulate: !national, editLineup: !national };
}
