import Link from "next/link";

import { TeamLogo } from "@/components/data/team-logo";
import { TabNav } from "@/components/tabs/tab-nav";
import { LinkSelect } from "@/components/toggle/link-select";
import {
  getRiderGames,
  getRiderHonours,
  getRiderStatLines,
} from "@/sports/speedway/api/rider-profile";
import { seasonLabel, type SeasonRiderView } from "@/sports/speedway/api/roster";
import type { SeasonId } from "@/sports/speedway/data/seasons";
import { buildTeamsHref, RIDER_PANEL_TABS, type TeamsParams } from "../../teams-params";
import { RiderGames } from "./rider-games";
import { RiderSkills } from "./rider-skills";
import { RiderStats } from "./rider-stats";
import { RiderTrophies } from "./rider-trophies";

type RiderPanelProps = {
  params: TeamsParams;
  /** The rider as he was in `season`. */
  rider: SeasonRiderView;
  season: SeasonId;
  seasons: SeasonId[];
};

/** Detail part of Teams > Riders. The close button comes from MasterDetail, the header leaves room. */
export function RiderPanel({ params, rider, season, seasons }: RiderPanelProps) {
  const href = (patch: Partial<TeamsParams>) =>
    buildTeamsHref(params, {
      rider: rider.id,
      riderSeason: season === params.season ? undefined : season,
      ...patch,
    });

  return (
    <div className="flex flex-col select-none">
      <header className="flex shrink-0 items-center gap-2.5 pr-9 pb-3">
        <TeamLogo color={rider.teamColor} icon={rider.teamIcon} className="size-10 text-xl" />
        <div className="flex min-w-0 flex-col">
          <h2 className="text-fg truncate text-base font-black tracking-wide uppercase sm:text-lg">
            {rider.firstName} {rider.lastName}
          </h2>
          <span className="text-fg-faint truncate text-[10px] font-bold uppercase">
            {rider.clubName ? (
              <Link
                href={buildTeamsHref(params, { tab: "clubs", team: rider.clubId })}
                className="text-brand hover:underline"
              >
                {rider.clubName}
              </Link>
            ) : (
              "Free agent"
            )}{" "}
            · {rider.age} y/o · {rider.nationName}
          </span>
        </div>
      </header>

      <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
        <span className="text-fg-faint text-[10px] font-bold tracking-wider uppercase">Season</span>
        <LinkSelect
          label="Rider season"
          value={season}
          options={seasons.map((id) => ({
            value: id,
            label: seasonLabel(id),
            href: href({ riderSeason: id === params.season ? undefined : id }),
          }))}
        />
      </div>

      <TabNav
        variant="aside"
        label="Rider details"
        active={params.riderPanel}
        tabs={RIDER_PANEL_TABS.map((tab) => ({
          id: tab.id,
          label: tab.label,
          href: href({ riderPanel: tab.id }),
        }))}
      />

      <RiderPanelContent panel={params.riderPanel} rider={rider} season={season} />
    </div>
  );
}

/** Only the open tab loads its data. */
async function RiderPanelContent({
  panel,
  rider,
  season,
}: {
  panel: TeamsParams["riderPanel"];
  rider: SeasonRiderView;
  season: SeasonId;
}) {
  if (panel === "games") return <RiderGames groups={await getRiderGames(season, rider.id)} />;
  if (panel === "skills") return <RiderSkills skills={rider.skills} />;
  if (panel === "trophy") return <RiderTrophies seasons={await getRiderHonours(rider.id)} />;
  return <RiderStats lines={await getRiderStatLines(season, rider.id)} />;
}
