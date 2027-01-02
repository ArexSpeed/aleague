import { LinkSelect } from "@/components/toggle/link-select";
import { getRosterOptions, seasonLabel } from "@/sports/speedway/api/roster";
import { SEASON_IDS } from "@/sports/speedway/data/seasons";
import { buildTeamsHref, type TeamsParams } from "../teams-params";

const ALL_TEAMS = "all";

/** Team selector (all teams, free agents, clubs) and, for All teams, the season. */
export function TransfersToolbar({ params }: { params: TeamsParams }) {
  const options = [
    { id: ALL_TEAMS, label: "All teams" },
    ...getRosterOptions().filter((option) => option.kind !== "nation"),
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3">
      <LinkSelect
        label="Team"
        value={params.transferTeam ?? ALL_TEAMS}
        options={options.map((option) => ({
          value: option.id,
          label: option.label,
          href: buildTeamsHref(params, {
            transferTeam: option.id === ALL_TEAMS ? undefined : option.id,
          }),
        }))}
      />
      {params.transferTeam ? null : (
        <LinkSelect
          label="Season"
          value={params.season}
          options={SEASON_IDS.map((season) => ({
            value: season,
            label: seasonLabel(season),
            href: buildTeamsHref(params, { season }),
          }))}
        />
      )}
    </div>
  );
}
