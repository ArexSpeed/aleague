import { matchHref } from "@/sports/speedway/api/match-links";
import { SegmentedControl } from "@/components/toggle/segmented-control";
import type { RegioFixturesView as RegioData, RegioGroupOption } from "@/sports/speedway/api/regio";
import { buildTournamentHref, type TournamentParams, type TournamentRound } from "../search-params";
import { RegioGroupFilter } from "./regio-group-filter";
import { RegioMatchCard } from "./regio-match-card";
import { RegioSimBar } from "./regio-sim-bar";

type Props = {
  params: TournamentParams;
  data: RegioData;
  groupOptions: RegioGroupOption[];
};

/** Fixtures of Regio: round R1-R6 and Final, group filter, a card per four-team match. */
export function RegioFixturesView({ params, data, groupOptions }: Props) {
  return (
    <div className="mt-1 min-w-0">
      <div className="mb-2 min-w-0 py-0.5">
        <SegmentedControl
          label="Round"
          variant="brand"
          options={data.rounds.map((round) => ({
            key: round.id,
            label: round.short,
            title: round.label,
            active: round.id === data.activeRound.id,
            href: buildTournamentHref(params, { round: round.id as TournamentRound }),
          }))}
        />
      </div>

      <RegioGroupFilter params={params} options={groupOptions} />
      <RegioSimBar round={data.activeRound.id} label={data.activeRound.label} group={params.group} />

      {data.note ? (
        <p className="mb-3 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-fg-muted">
          {data.note}
        </p>
      ) : null}

      <div
        className={
          data.matches.length === 1
            ? "mx-auto max-w-xl"
            : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        }
      >
        {data.matches.map((match) => (
          <RegioMatchCard
            key={match.id}
            match={match}
            hrefFor={(clubId) => buildTournamentHref(params, { team: clubId })}
            matchHref={matchHref(match.id)}
          />
        ))}
      </div>
    </div>
  );
}