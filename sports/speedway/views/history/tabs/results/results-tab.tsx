import { SegmentedControl } from "@/components/toggle/segmented-control";
import { getCompetitionHistory } from "@/sports/speedway/api/competition-history";
import { CupHistoryView } from "@/sports/speedway/views/competitions/cup/cup-history-view";
import { IndividualHistoryView } from "@/sports/speedway/views/competitions/individual/individual-history-view";
import { HistoryTab } from "@/sports/speedway/views/competitions/league/tabs/history/history-tab";
import { StandingsToolbar } from "@/sports/speedway/views/competitions/league/tabs/table/standings-toolbar";
import { NationHistoryTab } from "@/sports/speedway/views/competitions/nations/nation-history-tab";
import {
  REGIO_GROUP_OPTIONS,
  RegioHistoryView,
  TournamentsHistoryView,
} from "@/sports/speedway/views/competitions/tournaments/tournaments-history-view";
import { historyHref, type HistoryParams } from "../../search-params";

/** Tables and matches of one finished season. `params.season` is already a finished season. */
export async function ResultsTab({ params }: { params: HistoryParams }) {
  const { sport, season, view, venue } = params;
  const href = (patch: Partial<HistoryParams>) => historyHref(sport, { ...params, ...patch });
  const viewHref = (next: HistoryParams["view"]) => href({ view: next });
  const toolbar = (
    <StandingsToolbar
      venue={venue}
      view={view}
      venueHref={(next) => href({ venue: next })}
      viewHref={viewHref}
    />
  );

  switch (params.kind) {
    case "league":
      return (
        <HistoryTab
          sport={sport}
          season={season}
          group={params.group}
          venue={venue}
          view={view}
          toolbar={toolbar}
        />
      );

    case "nation":
      return (
        <NationHistoryTab
          sport={sport}
          season={season}
          competition={params.nation}
          category={params.category}
          venue={venue}
          view={view}
          toolbar={toolbar}
        />
      );

    case "cup": {
      const history = await getCompetitionHistory(
        season,
        params.cup === "supercup" ? "cup-supercup" : "cup-cup",
      );
      return (
        <CupHistoryView history={history} competition={params.cup} season={season} sport={sport} />
      );
    }

    case "tournaments": {
      if (params.tournament !== "regio") {
        const history = await getCompetitionHistory(season, `tournaments-${params.tournament}`);
        return (
          <TournamentsHistoryView
            history={history}
            competition={params.tournament}
            season={season}
            sport={sport}
          />
        );
      }
      const groups = await Promise.all(
        Array.from({ length: 8 }, async (_, i) => ({
          group: i + 1,
          history: await getCompetitionHistory(
            season,
            `tournaments-regio-g${(i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`,
          ),
        })),
      );
      return (
        <RegioHistoryView
          group={params.regioGroup}
          season={season}
          sport={sport}
          groups={groups}
          filter={
            <div className="mb-2 min-w-0 py-0.5">
              <SegmentedControl
                label="Group"
                variant="brand"
                options={REGIO_GROUP_OPTIONS.map((option) => ({
                  key: option.value,
                  label: option.label,
                  active: params.regioGroup === option.value,
                  href: href({ regioGroup: option.value as HistoryParams["regioGroup"] }),
                }))}
              />
            </div>
          }
        />
      );
    }

    case "individual": {
      const { field, division } = params;
      const history = await getCompetitionHistory(
        season,
        field === "gp" ? `individual-gp-${division}` : `individual-country-${field}-${division}`,
      );
      return (
        <IndividualHistoryView
          history={history}
          season={season}
          field={field}
          division={division}
          view={view}
          toolbar={<StandingsToolbar view={view} viewHref={viewHref} />}
          prefix={field === "gp" ? "R" : "T"}
          sport={sport as "speedway"}
        />
      );
    }
  }
}
