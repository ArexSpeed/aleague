import { getRoster, getSeasonRider, withLeagueStats } from "@/sports/speedway/api/roster";
import { SEASON_IDS } from "@/sports/speedway/data/seasons";
import { buildTeamsHref, type TeamsParams } from "../../teams-params";
import { sortByAverage, sortBySkills } from "../../riders/sort";
import type { TeamsAside } from "../team-aside";
import { RiderPanel } from "./rider-panel";

/** The rider shown when none is selected: the first one of the list. */
async function firstRiderId(params: TeamsParams): Promise<string | undefined> {
  const { riders } = await getRoster(params.season, params.roster);
  return params.metrics === "stats"
    ? sortByAverage(await withLeagueStats(params.season, riders))[0]?.id
    : sortBySkills(riders)[0]?.id;
}

/** On lg+ always a rider; the mobile drawer opens only for ?rider=. */
export async function getRiderAside(params: TeamsParams): Promise<TeamsAside> {
  const closeHref = buildTeamsHref(params, {
    rider: undefined,
    riderPanel: "stats",
    riderSeason: undefined,
  });

  const riderId = params.rider ?? (await firstRiderId(params));
  if (!riderId) return { detail: null, open: false, closeHref };

  // Age, club and skills of every season the rider is in: they fill the season selector.
  const seasons = (
    await Promise.all(
      SEASON_IDS.map(async (season) => ({ season, rider: await getSeasonRider(season, riderId) })),
    )
  ).flatMap(({ season, rider }) => (rider ? [{ season, rider }] : []));

  const wanted = params.riderSeason ?? params.season;
  const shown = seasons.find((item) => item.season === wanted) ?? seasons.at(-1);
  if (!shown) return { detail: null, open: false, closeHref };

  return {
    detail: (
      <RiderPanel
        params={params}
        rider={shown.rider}
        season={shown.season}
        seasons={seasons.map((item) => item.season)}
      />
    ),
    open: Boolean(params.rider),
    closeHref,
  };
}
