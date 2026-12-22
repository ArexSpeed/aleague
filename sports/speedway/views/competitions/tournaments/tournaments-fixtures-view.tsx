import { matchHref } from "@/sports/speedway/api/match-links";
import Link from "next/link";
import { Info, Sparkles } from "lucide-react";
import { SegmentedControl } from "@/components/toggle/segmented-control";
import type { TournamentViewData } from "@/sports/speedway/api/tournaments";
import { BestThirdPlacedPanel } from "./best-third-placed-panel";
import { buildTournamentHref, type TournamentParams, type TournamentRound } from "./search-params";
import { TournamentGroupCard } from "./tournament-group-card";
import { TournamentSimBar } from "./tournament-sim-bar";

type Props = { params: TournamentParams; data: TournamentViewData };

/** Rounds of Pairs and Fours (groups per round). Shown under Table for now. */
/** Fixtures of Pairs and Fours: rounds, groups and the clubs in them. */
export function TournamentsFixturesView({ params, data }: Props) {
  return (
    <div className="mt-1 min-w-0">
      {data.rounds.length > 0 ? (
        <div className="mb-2 min-w-0 py-0.5">
          <SegmentedControl
            label="Round"
            variant="brand"
            options={data.rounds.map((round) => ({
              key: round.id,
              label: round.label,
              active: params.round === round.id,
              href: buildTournamentHref(params, { round: round.id as TournamentRound }),
            }))}
          />
        </div>
      ) : null}

      {data.def.matchFormat ? (
        <TournamentSimBar
          competition={params.competition}
          round={data.activeRound.id}
          label={data.activeRound.label}
        />
      ) : null}

      {data.pendingReason ? (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-fg-muted">
            <Info className="size-4 shrink-0 text-brand" aria-hidden />
            <span className="font-semibold">{data.pendingReason}</span>
          </div>
          {data.def.matchFormat ? null : (
            <Link
              href={buildTournamentHref(params, { preview: !params.preview })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-control px-2.5 py-1 text-[11px] font-bold text-fg transition-colors hover:bg-control-active"
            >
              <Sparkles className="size-3 text-brand" aria-hidden />
              <span>{params.preview ? "Pokaż placeholdery" : "Podgląd rozlosowanych grup"}</span>
            </Link>
          )}
        </div>
      ) : params.preview && !data.def.matchFormat ? (
        <div className="mb-3.5 flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2 text-xs">
          <span className="font-semibold text-fg-muted">
            Tryb podglądu rozlosowania koszyków z ziarnem (dane demonstracyjne)
          </span>
          <Link
            href={buildTournamentHref(params, { preview: false })}
            className="rounded-lg border border-line bg-control px-2 py-0.5 text-[11px] font-bold text-fg hover:bg-control-active"
          >
            Wyłącz podgląd
          </Link>
        </div>
      ) : null}

      <div
        className={
          data.activeRound.groupCount === 1
            ? "mx-auto max-w-xl"
            : "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        }
      >
        {data.groups.map((group) => (
           <TournamentGroupCard
            key={group.groupNumber}
            group={group}
            hrefFor={(clubId) => buildTournamentHref(params, { team: clubId })}
            matchHref={group.matchId ? matchHref(group.matchId) : undefined}
          />
        ))}
      </div>

      {data.thirdPlacedRanking && data.activeRound.id === "r1" ? (
        <BestThirdPlacedPanel
          items={data.thirdPlacedRanking}
          hrefFor={(clubId) => buildTournamentHref(params, { team: clubId })}
        />
      ) : null}
    </div>
  );
}