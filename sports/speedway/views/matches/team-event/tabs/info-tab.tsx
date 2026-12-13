import Link from "next/link";

import { StatTile } from "@/components/data/stat-tile";
import { TeamLogo } from "@/components/data/team-logo";
import type { Helmet } from "@/sports/speedway/engine/v1";
import type { EventMatchView } from "@/sports/speedway/api/team-event-match";
import { surfaceLabel, WEATHER_LABEL } from "../../individual-tournament/format";
import { HelmetBadge } from "../../match/shared/helmet";
import { buildEventHref, type EventParams } from "../event-params";

const FOURS_HELMETS: readonly Helmet[] = ["red", "blue", "white", "yellow"];
import { EventStatsSummary } from "./info/event-stats-summary";
import { HeatSummary } from "./info/heat-summary";

const STATUS_LABEL = {
  "not-started": "Not started",
  "in-progress": "In progress",
  finished: "Finished",
} as const;

/** Info tab: which match it is, its conditions and the teams (in the table order once heats are ridden). */
export function InfoTab({ match, params }: { match: EventMatchView; params: EventParams }) {
  const unit = match.matchFormat.startsWith("pairs") ? "Pair" : "Team";
  const started = match.heatsPlayed > 0;
  const standingOf = new Map(match.standings.map((row) => [row.team, row]));
  const teams = [...(match.teams ?? [])].sort(
    (a, b) =>
      (started ? standingOf.get(a.index)!.position - standingOf.get(b.index)!.position : 0) ||
      a.index - b.index,
  );

  return (
    <div className="space-y-3 pt-3 pb-3">
      <section className="rounded-2xl border border-line bg-surface p-4">
        <p className="flex items-center gap-2 text-[10px] font-black tracking-widest text-brand uppercase">
          <span className="size-2 rounded-full bg-brand" aria-hidden />
          {match.title}
        </p>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-black text-fg uppercase">{match.label}</h1>
            <p className="text-sm font-semibold text-fg-muted">Host: {match.host.name}</p>
          </div>
          <span className="shrink-0 rounded-md bg-fg/5 px-2 py-1 text-[11px] font-bold text-fg-muted">
            {STATUS_LABEL[match.status]}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <StatTile label="Heats" value={`${match.heatsPlayed} / ${match.heatsTotal}`} />
          <StatTile label="Teams" value={match.teams?.length ?? "–"} />
          <StatTile label="Weather" value={match.weather ? WEATHER_LABEL[match.weather] : "–"} />
          <StatTile
            label="Track"
            value={
              match.track.trackLength
                ? `${match.track.trackLength} m · ${surfaceLabel(match.track.surface)}`
                : "–"
            }
          />
        </div>
      </section>

      {match.teams ? (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">
            {match.status === "finished" ? "Result" : started ? "Standings so far" : "Draw"}
          </h2>
          <ol className="divide-y divide-line pt-1">
            {teams.map((team, i) => (
              <li key={team.index} className="flex items-center gap-3 py-2">
                <span className="w-5 text-center text-xs font-black text-fg-muted">
                  {started ? standingOf.get(team.index)!.position : i + 1}
                </span>
                {!match.matchFormat.startsWith("pairs") ? (
                  <HelmetBadge
                    helmet={FOURS_HELMETS[team.index]!}
                    number={team.label}
                  />
                ) : null}
                <TeamLogo color={team.color} icon={team.code} className="size-8 text-sm" />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-black text-fg uppercase">
                    {team.name}
                  </span>
                  <span className="block text-[11px] font-bold text-fg-faint uppercase">
                    {unit} {team.label}
                  </span>
                </span>
                {started ? (
                  <span className="rounded-lg bg-brand px-2 py-0.5 text-xs font-black text-brand-foreground">
                    {standingOf.get(team.index)!.points} pts
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          {started ? null : (
            <p className="pt-1 text-[11px] font-semibold text-fg-faint">
              The draw is fixed when the first heat is ridden.
            </p>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-line p-4 text-sm font-semibold text-fg-muted">
          <p className="text-center">This match waits for the earlier matches:</p>
          <ul className="mt-2 space-y-1 text-center text-xs font-bold text-fg-faint uppercase">
            {match.waitingFor.map((caption, i) => (
              <li key={i}>{caption}</li>
            ))}
          </ul>
        </section>
      )}

      {started ? (
        <>
          <HeatSummary match={match} params={params} />
          <EventStatsSummary match={match} params={params} />
        </>
      ) : null}

      {match.teams && !started ? (
        <p className="text-center text-sm font-semibold text-fg-muted">
          See all{" "}
          <Link
            href={buildEventHref(params, { tab: "heats" })}
            className="font-bold text-brand hover:underline"
          >
            heats
          </Link>
          {" "}or the{" "}
          <Link
            href={buildEventHref(params, { panel: "points" })}
            scroll={false}
            className="font-bold text-brand hover:underline"
          >
            points of the riders
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}