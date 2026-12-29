import { LinkSelect } from "@/components/toggle/link-select";
import { MetricsToggle } from "@/components/toggle/metrics-toggle";
import { seasonLabel } from "@/sports/speedway/api/roster";
import { SEASON_IDS } from "@/sports/speedway/data/seasons";
import type { TeamStanding } from "@/sports/speedway/api/team-standing";
import { ordinal } from "@/sports/speedway/sim/individual/labels";
import type { RosterTeamOption } from "@/sports/speedway/types/roster";
import { buildTeamsHref, type TeamsParams } from "../teams-params";

type RosterToolbarProps = {
  params: TeamsParams;
  options: readonly RosterTeamOption[];
  /** Team really shown (the URL value after the fallback). */
  teamId: string;
  count: number;
  /** League of the selected club in the selected season; null for a nation and free agents. */
  standing: TeamStanding | null;
};

/** Team selector (clubs, nations, free agents) and season selector. State lives in the URL. */
export function RosterToolbar({ params, options, teamId, count, standing }: RosterToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label="Team"
          value={teamId}
          options={options.map((option) => ({
            value: option.id,
            label: option.label,
            href: buildTeamsHref(params, {
              roster: option.id,
              rider: undefined,
              riderSeason: undefined,
            }),
          }))}
        />
        <LinkSelect
          label="Season"
          value={params.season}
          options={SEASON_IDS.map((season) => ({
            value: season,
            label: seasonLabel(season),
            href: buildTeamsHref(params, { season, roster: teamId, riderSeason: undefined }),
          }))}
        />
        {standing ? (
          <span className="border-line bg-surface text-fg flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs font-bold">
            {standing.league}
            <span className="text-fg-faint" aria-hidden>
              ·
            </span>
            <span className="text-brand">
              {standing.place === null ? "–" : `${ordinal(standing.place)} place`}
            </span>
          </span>
        ) : null}
        <MetricsToggle
          value={params.metrics}
          hrefFor={(metrics) => buildTeamsHref(params, { metrics, roster: teamId })}
        />
      </div>
      <span className="text-fg-faint shrink-0 text-sm font-bold">{count} riders</span>
    </div>
  );
}
