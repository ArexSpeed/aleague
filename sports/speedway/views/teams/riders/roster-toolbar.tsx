import { LinkSelect } from "@/components/toggle/link-select";
import { MetricsToggle } from "@/components/toggle/metrics-toggle";
import { SEASON_IDS, seasonLabel } from "@/sports/speedway/api/roster";
import type { RosterTeamOption } from "@/sports/speedway/types/roster";
import { buildTeamsHref, type TeamsParams } from "../teams-params";

type RosterToolbarProps = {
  params: TeamsParams;
  options: readonly RosterTeamOption[];
  /** Team really shown (the URL value after the fallback). */
  teamId: string;
  count: number;
};

/** Team selector (clubs, nations, free agents) and season selector. State lives in the URL. */
export function RosterToolbar({ params, options, teamId, count }: RosterToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label="Team"
          value={teamId}
          options={options.map((option) => ({
            value: option.id,
            label: option.label,
            href: buildTeamsHref(params, { roster: option.id }),
          }))}
        />
        <LinkSelect
          label="Season"
          value={params.season}
          options={SEASON_IDS.map((season) => ({
            value: season,
            label: seasonLabel(season),
            href: buildTeamsHref(params, { season, roster: teamId }),
          }))}
        />
        <MetricsToggle
          value={params.metrics}
          hrefFor={(metrics) => buildTeamsHref(params, { metrics, roster: teamId })}
        />
      </div>
      <span className="shrink-0 text-sm font-bold text-fg-faint">{count} riders</span>
    </div>
  );
}
