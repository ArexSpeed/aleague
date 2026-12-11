import { SegmentedControl } from "@/components/toggle/segmented-control";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { buildEventHref, type EventParams } from "../event-params";
import { HeatCard } from "./heat-card";
import { EventSimBar } from "../sim/event-sim-bar";

/** Heats tab: test tools, All / Unplayed filter and a card per heat (two columns on wide screens). */
export function HeatsTab({ match, params }: { match: EventMatchView; params: EventParams }) {
  if (!match.teams) {
    return (
      <p className="p-4 text-center text-sm font-semibold text-fg-faint">
        The heats are known when the earlier matches are ridden.
      </p>
    );
  }

  const unplayed = match.heats.filter((heat) => !heat.played);
  const heats = params.show === "unplayed" ? unplayed : match.heats;

  return (
    <div className="space-y-3 pt-3 pb-3">
      <EventSimBar match={match} />

      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-black text-fg uppercase">
          <span className="size-3 rounded-full bg-brand" aria-hidden />
          Heats
        </h2>
        <SegmentedControl
          label="Heats filter"
          variant="brand"
          options={[
            {
              key: "all",
              label: `All (${match.heats.length})`,
              active: params.show === "all",
              href: buildEventHref(params, { show: "all" }),
            },
            {
              key: "unplayed",
              label: `Unplayed (${unplayed.length})`,
              active: params.show === "unplayed",
              href: buildEventHref(params, { show: "unplayed" }),
            },
          ]}
        />
      </div>

      {heats.length === 0 ? (
        <p className="p-4 text-center text-sm font-semibold text-fg-faint">All heats have been run</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {heats.map((heat) => (
            <HeatCard key={heat.number} heat={heat} params={params} />
          ))}
        </ul>
      )}
    </div>
  );
}