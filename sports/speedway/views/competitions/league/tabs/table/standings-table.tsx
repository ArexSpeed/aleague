import { TableHeader } from "@/components/table/table-header";
import type { LeagueTeam } from "@/sports/speedway/types/league";
import type { TableDensity } from "@/components/table/table-row";
import type { Venue } from "@/components/toggle/venue-toggle";
import { getStandingsColumns } from "./standings-columns";
import { StandingsRow } from "./standings-row";

/** The header sticks to the top of the scroll area; rows scroll under it. */
export function StandingsTable({
  title,
  teams,
  venue,
  view,
  selected,
  hrefFor,
}: {
  title: string | null;
  teams: LeagueTeam[];
  venue: Venue;
  view: TableDensity;
  selected?: string | undefined;
  /** Without it the rows are not links (History: a click would open the team of the current season). */
  hrefFor?: (teamId: string) => string;
}) {
  const sorted = [...teams].sort((a, b) => a.pos - b.pos);
  const columns = getStandingsColumns(venue);

  return (
    <div>
      <div className="bg-main sticky top-0 z-10">
        {title ? (
          <h3 className="text-fg-muted px-2 pt-2 pb-1 text-[11px] font-black tracking-wider uppercase">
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
            selected={selected === team.id}
            {...(hrefFor ? { href: hrefFor(team.id) } : {})}
            density={view}
          />
        ))}
      </ol>
    </div>
  );
}
