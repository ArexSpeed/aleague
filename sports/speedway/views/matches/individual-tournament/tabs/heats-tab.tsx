import { SegmentedControl } from "@/components/toggle/segmented-control";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { buildTournamentHref, type TournamentParams } from "../tournament-params";
import { HeatCard } from "./heat-card";

/** Heats tab: All / Unplayed filter and a card per heat (two columns on wide screens). */
export function HeatsTab({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const unplayed = tournament.heats.filter((heat) => !heat.played);
  const heats = params.show === "unplayed" ? unplayed : tournament.heats;

  return (
    <div className="space-y-3 pt-3 pb-3">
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
              label: `All (${tournament.heats.length})`,
              active: params.show === "all",
              href: buildTournamentHref(params, { show: "all" }),
            },
            {
              key: "unplayed",
              label: `Unplayed (${unplayed.length})`,
              active: params.show === "unplayed",
              href: buildTournamentHref(params, { show: "unplayed" }),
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