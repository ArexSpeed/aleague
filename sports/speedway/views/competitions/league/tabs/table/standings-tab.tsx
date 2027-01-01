import { getLeagueTables, type LeagueTableGroup } from "@/sports/speedway/api/league";
import { getNationJuniorTeams, getNationLeagueTeams } from "@/sports/speedway/api/nations";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { StandingsLegend } from "./standings-legend";
import { StandingsTable } from "./standings-table";
import { StandingsToolbar } from "./standings-toolbar";

async function loadTables(params: LeagueParams): Promise<LeagueTableGroup[]> {
  if (params.kind !== "nation") return getLeagueTables(params.group);
  const teams =
    params.competition === "junior" ? await getNationJuniorTeams() : await getNationLeagueTeams();
  return [{ id: "nation", title: null, teams }];
}

/** Table tab: venue/view toolbar, one table per group, legend. */
export async function StandingsTab({ params }: { params: LeagueParams }) {
  const tables = await loadTables(params);
  const teams = tables.flatMap((table) => table.teams);

  return (
    <div className="mt-1 min-w-0">
      <StandingsToolbar
        venue={params.venue}
        view={params.view}
        venueHref={(venue) => buildLeagueHref(params, { venue })}
        viewHref={(view) => buildLeagueHref(params, { view })}
      />
      {tables.map((table) => (
        <StandingsTable
          key={table.id}
          title={table.title}
          teams={table.teams}
          venue={params.venue}
          view={params.view}
          selected={params.team}
          hrefFor={(team) => buildLeagueHref(params, { team })}
        />
      ))}
      <StandingsLegend
        promotion={teams.some((team) => team.zone === "promotion")}
        // Tables without zones (nations) mark the last place, as before.
        relegation={teams.some((team) => team.zone === "relegation" || !team.zone)}
      />
    </div>
  );
}
