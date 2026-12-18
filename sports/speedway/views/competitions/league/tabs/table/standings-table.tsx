import { TableHeader } from "@/components/table/table-header";
import type { LeagueTeam } from "@/sports/speedway/types/league";
import { buildLeagueHref, type LeagueParams } from "@/sports/speedway/views/competitions/league/search-params";
import { getStandingsColumns } from "./standings-columns";
import { StandingsRow } from "./standings-row";

/** The header sticks to the top of the scroll area; rows scroll under it. */
export function StandingsTable({
  title,
  teams,
  params,
  linkRows = true,
}: {
  title: string | null;
  teams: LeagueTeam[];
  params: LeagueParams;
  /** False in History: a click would open the team of the current season. */
  linkRows?: boolean;
}) {
  const sorted = [...teams].sort((a, b) => a.pos - b.pos);
  const columns = getStandingsColumns(params.venue);

  return (
    <div>
      <div className="sticky top-0 z-10 bg-main">
        {title ? (
          <h3 className="px-2 pt-2 pb-1 text-[11px] font-black tracking-wider text-fg-muted uppercase">
            {title}
          </h3>
        ) : null}
        <TableHeader
          columns={columns}
          lead={
            <>
              <span className="w-6 text-center font-bold sm:w-7">#</span>
              <span>Team</span>
            </>
          }
        />
      </div>

      <ol className="px-1 pb-1">
        {sorted.map((team) => (
          <StandingsRow
            key={team.id}
            team={team}
            totalTeams={sorted.length}
            columns={columns}
            selected={linkRows && params.team === team.id}
            href={linkRows ? buildLeagueHref(params, { team: team.id }) : undefined}
            density={params.view}
          />
        ))}
      </ol>
    </div>
  );
}