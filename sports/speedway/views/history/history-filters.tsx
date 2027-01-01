import { SegmentedControl } from "@/components/toggle/segmented-control";
import { cn } from "@/lib/utils";
import { COMPETITION_KINDS } from "@/sports/speedway/competitions-config";
import { SUB_FILTERS } from "@/sports/speedway/views/competitions/league/search-params";
import { SeasonFilter } from "@/sports/speedway/views/competitions/shared/history/season-filter";
import { HISTORY_FIELDS, historyHref, type HistoryParams } from "./search-params";

type Option = { id: string; label: string; dot?: string | undefined };

function Line({
  label,
  options,
  active,
  hrefFor,
}: {
  label: string;
  options: readonly Option[];
  active: string;
  hrefFor: (id: string) => string;
}) {
  return (
    <div className="min-w-0 py-0.5">
      <SegmentedControl
        label={label}
        variant="brand"
        options={options.map((option) => ({
          key: option.id,
          active: active === option.id,
          href: hrefFor(option.id),
          label: (
            <>
              {option.dot ? (
                <span className={cn("border-line size-2.5 rounded-full border", option.dot)} />
              ) : null}
              <span>{option.label}</span>
            </>
          ),
        }))}
      />
    </div>
  );
}

/** The options of a filter line of Competitions, so both pages list the same competitions. */
const linesOf = (kind: "cup" | "tournaments" | "individual", parameter: string) =>
  COMPETITION_KINDS.find((item) => item.id === kind)!.lines.find(
    (line) => line.parameter === parameter,
  )!.options;

/** Competition kind, its sub-filters and (Results, Stats) the season. */
export function HistoryFilters({ params }: { params: HistoryParams }) {
  const { sport, kind } = params;
  const href = (patch: Partial<HistoryParams>) => historyHref(sport, { ...params, ...patch });
  const hasSeason = params.tab === "results" || params.tab === "stats";
  const hasCategory = kind === "nation" && (params.nation === "fours" || params.nation === "pairs");

  return (
    <div className="mt-1 mb-0.5 flex shrink-0 flex-col gap-1">
      <Line
        label="Competition kind"
        options={COMPETITION_KINDS}
        active={kind}
        // Another kind starts from its default sub-filters; tab, season and view stay.
        hrefFor={(id) =>
          historyHref(sport, {
            tab: params.tab,
            season: params.season,
            view: params.view,
            venue: params.venue,
            kind: id as HistoryParams["kind"],
          })
        }
      />
      {kind === "league" ? (
        <Line
          label="Group"
          options={SUB_FILTERS.league}
          active={params.group}
          hrefFor={(id) => href({ group: id as HistoryParams["group"] })}
        />
      ) : null}
      {kind === "nation" ? (
        <Line
          label="Competition"
          options={SUB_FILTERS.nation}
          active={params.nation}
          hrefFor={(id) => href({ nation: id as HistoryParams["nation"] })}
        />
      ) : null}
      {kind === "cup" ? (
        <Line
          label="Cup"
          options={linesOf("cup", "competition")}
          active={params.cup}
          hrefFor={(id) => href({ cup: id as HistoryParams["cup"] })}
        />
      ) : null}
      {kind === "tournaments" ? (
        <Line
          label="Tournament"
          options={linesOf("tournaments", "competition")}
          active={params.tournament}
          hrefFor={(id) => href({ tournament: id as HistoryParams["tournament"] })}
        />
      ) : null}
      {kind === "individual" ? (
        <>
          <Line
            label="Division"
            options={linesOf("individual", "division")}
            active={params.division}
            hrefFor={(id) => href({ division: id as HistoryParams["division"] })}
          />
          <Line
            label="Country"
            options={HISTORY_FIELDS}
            active={params.field}
            hrefFor={(id) => href({ field: id as HistoryParams["field"] })}
          />
        </>
      ) : null}
      {hasSeason ? (
        <SeasonFilter active={params.season} hrefFor={(season) => href({ season })} />
      ) : null}
      {hasCategory ? (
        <Line
          label="Category"
          options={[
            { id: "senior", label: "Seniors" },
            { id: "junior", label: "Juniors" },
          ]}
          active={params.category}
          hrefFor={(id) => href({ category: id as HistoryParams["category"] })}
        />
      ) : null}
    </div>
  );
}
