import {
  getNationOptions,
  getRoster,
  getRosterOptions,
  withLeagueStats,
} from "@/sports/speedway/api/roster";
import { getTeamStanding } from "@/sports/speedway/api/team-standing";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { FREE_AGENTS_ID } from "@/sports/speedway/types/roster";
import { readSeasonStatus } from "@/sports/speedway/sim/season-store";
import { buildTeamsHref, type TeamsParams } from "../teams-params";
import { AddRiderButton } from "../rider-actions";
import { RosterEditorProvider } from "../roster-editor";
import { RosterStatsTable, RosterTable } from "./roster-table";
import { RosterToolbar } from "./roster-toolbar";

/** Riders tab: pick a club / nation / free agents and a season, then view skills or league stats. */
export async function RidersTab({ params }: { params: TeamsParams }) {
  const options = getRosterOptions(params.season);
  const roster = await getRoster(params.season, params.roster);
  /** Only the current season can be changed: Edit, Transfer and Add rider. */
  const editable =
    params.season === CURRENT_SEASON_ID &&
    (await readSeasonStatus(CURRENT_SEASON_ID)) === "active";
  /** Stats: league statistics of the selected season; Skills needs no results at all. */
  const statsRiders =
    params.metrics === "stats" ? await withLeagueStats(params.season, roster.riders) : null;
  const standing = await getTeamStanding(params.season, roster.teamId);
  const rowProps = {
    editable,
    selectedId: params.rider,
    hrefFor: (rider: string) => buildTeamsHref(params, { rider, roster: roster.teamId }),
  };

  const content = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col pb-3">
      <RosterToolbar
        params={params}
        options={options}
        teamId={roster.teamId}
        count={roster.riders.length}
        standing={standing}
      />

      <div className="mt-2 flex min-h-0 min-w-0 flex-1 flex-col">
        {roster.riders.length === 0 ? (
          <p className="p-6 text-center text-sm font-semibold text-fg-faint">
            {roster.teamId === FREE_AGENTS_ID ? "No free agents in this season" : "No riders"}
          </p>
        ) : statsRiders ? (
          <RosterStatsTable riders={statsRiders} {...rowProps} />
        ) : (
          <RosterTable riders={roster.riders} {...rowProps} />
        )}
        {editable ? <AddRiderButton /> : null}
      </div>
    </div>
  );

  if (!editable) return content;

  const selectedClub = options.find(
    (option) => option.id === roster.teamId && option.kind === "club",
  );
  return (
    <RosterEditorProvider
      clubs={options
        .filter((option) => option.kind === "club")
        .map(({ id, label }) => ({ id, label }))}
      nations={getNationOptions(params.season)}
      defaultClubId={selectedClub?.id ?? ""}
    >
      {content}
    </RosterEditorProvider>
  );
}
