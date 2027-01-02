import type { ReactNode } from "react";

import { FixtureList } from "@/components/fixtures/fixture-list";
import type { TableDensity } from "@/components/table/table-row";
import type { Venue } from "@/components/toggle/venue-toggle";
import { getLeagueHistory } from "@/sports/speedway/api/league-history";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import { StandingsLegend } from "@/sports/speedway/views/competitions/league/tabs/table/standings-legend";
import { StandingsTable } from "@/sports/speedway/views/competitions/league/tabs/table/standings-table";
import { toHistoryGroups } from "./history-fixtures";

/**
 * League tables and fixtures of a finished season, used by the History tab of Competitions and by
 * the History page. The caller builds the toolbar, so each page keeps its own links.
 */
export async function HistoryTab({
  sport,
  season,
  group,
  venue,
  view,
  toolbar,
}: {
  sport: string;
  season: HistorySeasonId;
  group: string;
  venue: Venue;
  view: TableDensity;
  toolbar: ReactNode;
}) {
  const { tables, fixtures } = await getLeagueHistory(season, group);
  const teams = tables.flatMap((table) => table.teams);

  return (
    <div className="mt-1 min-w-0">
      {toolbar}
      {tables.map((table) => (
        <StandingsTable
          key={table.id}
          title={table.title}
          teams={table.teams}
          venue={venue}
          view={view}
        />
      ))}
      <StandingsLegend
        promotion={teams.some((team) => team.zone === "promotion")}
        relegation={teams.some((team) => team.zone === "relegation")}
      />

      <h3 className="text-fg-muted px-2 pt-4 pb-1 text-[11px] font-black tracking-wider uppercase">
        Fixtures
      </h3>
      <FixtureList groups={toHistoryGroups(fixtures, sport, season)} empty="Brak meczów" />
    </div>
  );
}
