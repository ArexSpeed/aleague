import { cn } from "@/lib/utils";
import { SegmentedControl } from "@/components/toggle/segmented-control";
import {
  buildLeagueHref,
  hasCategory,
  SEASONS,
  SUB_FILTERS,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { competitionsHref } from "@/lib/paths";
import { historySeasonLabel } from "@/sports/speedway/data/history/seasons";
import { COMPETITION_KINDS as COMPETITION_KIND_CONFIG } from "@/sports/speedway/competitions-config";

/** Shared by every league/regio/nation tab: kind, kind-dependent group, and Seniors / Juniors for 4Teams and Pairs. */
export function LeagueFilters({ params }: { params: LeagueParams }) {
  return (
    <div className="mt-1 mb-0.5 flex shrink-0 flex-col gap-1">
      <div className="py-0.5">
        <SegmentedControl
          label="Competition kind"
          variant="brand"
          options={COMPETITION_KIND_CONFIG.map((kind) => ({
            key: kind.id,
            label: kind.label,
            active: params.kind === kind.id,
            href: kind.leagueKind
              ? buildLeagueHref(params, { kind: kind.id, group: "all" })
              : competitionsHref({ sport: params.sport, kind: kind.id }),
          }))}
        />
      </div>

      <div className="min-w-0 py-0.5">
        <SegmentedControl
          label={params.kind === "nation" ? "Competition" : "Group"}
          variant="brand"
          options={SUB_FILTERS[params.kind].map((filter) => ({
            key: filter.id,
            active:
              params.kind === "nation"
                ? params.competition === filter.id
                : params.group === filter.id,
            href:
              params.kind === "nation"
                ? buildLeagueHref(params, { competition: filter.id as LeagueParams["competition"] })
                : buildLeagueHref(params, { group: filter.id }),
            label: (
              <>
                {filter.dot ? (
                  <span className={cn("size-2.5 rounded-full border border-line", filter.dot)} />
                ) : null}
                <span>{filter.label}</span>
              </>
            ),
          }))}
        />
      </div>
      {params.tab === "history" && params.kind === "league" ? (
        <div className="min-w-0 py-0.5">
          <SegmentedControl
            label="Season"
            variant="brand"
            options={SEASONS.map((season) => ({
              key: season,
              label: historySeasonLabel(season),
              active: params.season === season,
              href: buildLeagueHref(params, { season }),
            }))}
          />
        </div>
      ) : null}
      {hasCategory(params.kind, params.competition) ? (
        <div className="min-w-0 py-0.5">
          <SegmentedControl
            label="Category"
            variant="brand"
            options={[
              { key: "senior", label: "Seniors" },
              { key: "junior", label: "Juniors" },
            ].map((option) => ({
              ...option,
              active: params.category === option.key,
              href: buildLeagueHref(params, { category: option.key as LeagueParams["category"] }),
            }))}
          />
        </div>
      ) : null}
    </div>
  );
}