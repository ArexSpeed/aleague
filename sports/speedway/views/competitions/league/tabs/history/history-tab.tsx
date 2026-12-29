import { FixtureList } from "@/components/fixtures/fixture-list";
import { getLeagueHistory } from "@/sports/speedway/api/league-history";
import type { LeagueParams } from "../../search-params";
import { StandingsLegend } from "../table/standings-legend";
import { StandingsTable } from "../table/standings-table";
import { StandingsToolbar } from "../table/standings-toolbar";
import { toHistoryGroups } from "./history-fixtures";

/**
 * History tab: the Table and the Fixtures of a finished season (selected in the Season filter).
 * Same look as the Table tab, with the fixtures list under it. Rows and cards are not links:
 * the team and match pages show the current season.
 */
export async function HistoryTab({ params }: { params: LeagueParams }) {
  const { tables, fixtures } = await getLeagueHistory(params.season, params.group);
  const teams = tables.flatMap((table) => table.teams);

  return (
    <div className="mt-1 min-w-0">
      <StandingsToolbar params={params} />
      {tables.map((table) => (
        <StandingsTable
          key={table.id}
          title={table.title}
          teams={table.teams}
          params={params}
          linkRows={false}
        />
      ))}
      <StandingsLegend
        promotion={teams.some((team) => team.zone === "promotion")}
        relegation={teams.some((team) => team.zone === "relegation")}
      />

      <h3 className="text-fg-muted px-2 pt-4 pb-1 text-[11px] font-black tracking-wider uppercase">
        Fixtures
      </h3>
      <FixtureList
        groups={toHistoryGroups(fixtures, params.sport, params.season)}
        empty="Brak meczów"
      />
    </div>
  );
}
