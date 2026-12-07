import Link from "next/link";

import { StatTile } from "@/components/data/stat-tile";
import type { IndividualTournamentData } from "@/sports/speedway/api/individual";
import { buildTournamentHref, heatHref, riderHref, type TournamentParams } from "../tournament-params";
import { DIVISION_LABEL, STATUS_LABEL, surfaceLabel, WEATHER_LABEL } from "../format";

type StageRow = { label: string; state: string; heat: number };
const KICKER = { country: "Country", gp: "GP", gpe: "GPE" } as const;

/** Info tab: which tournament it is, the state of every round and, once finished, the podium. */
export function InfoTab({
  tournament,
  params,
}: {
  tournament: IndividualTournamentData;
  params: TournamentParams;
}) {
  const nameOf = new Map(tournament.riders.map((rider) => [rider.id, rider]));
  const regular = tournament.heats.filter((heat) => heat.stage === "regular");
  const regularPlayed = regular.filter((heat) => heat.played).length;
  const stages: StageRow[] = [
    {
      label: "Regular round",
      state: tournament.regularDone ? "Done" : `${regularPlayed} / ${regular.length} heats`,
      heat: Math.min(regularPlayed + 1, regular.length),
    },
    ...tournament.heats
      .filter((heat) => heat.stage !== "regular")
      .map((heat) => ({
        label: heat.title,
        state: heat.played ? "Done" : "Not ridden",
        heat: heat.number,
      })),
  ];

  const names = (ids: string[]) => ids.flatMap((id) => nameOf.get(id) ?? []);

  return (
    <div className="space-y-3 pt-3 pb-3">
      <section className="rounded-2xl border border-line bg-surface p-4">
        <p className="flex items-center gap-2 text-[10px] font-black tracking-widest text-brand uppercase">
          <span className="size-2 rounded-full bg-brand" aria-hidden />
          Individual · {KICKER[tournament.competition]}
        </p>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-black text-fg uppercase">
              {tournament.nation.name} {DIVISION_LABEL[tournament.division]}
            </h1>
            <p className="text-sm font-semibold text-fg-muted">
              {tournament.competition === "gpe"
                ? "Qualifier for the Grand Prix"
                : `${tournament.competition === "gp" ? "Round" : "Tournament"} ${tournament.tournament} of ${tournament.tournaments}`}
            </p>
          </div>
          <span className="shrink-0 rounded-md bg-fg/5 px-2 py-1 text-[11px] font-bold text-fg-muted">
            {STATUS_LABEL[tournament.status]}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <StatTile label="Heats" value={`${tournament.heatsPlayed} / ${tournament.heatsTotal}`} />
          <StatTile label="Riders" value={tournament.riders.length} />
          <StatTile label="Weather" value={WEATHER_LABEL[tournament.weather]} />
          <StatTile
            label="Track"
            value={`${tournament.track.trackLength} m · ${surfaceLabel(tournament.track.surface)}`}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">Rounds</h2>
        <ul className="divide-y divide-line pt-1">
          {stages.map((stage) => (
            <li key={stage.label}>
              <Link
                href={heatHref(params, stage.heat)}
                scroll={false}
                className="flex items-center justify-between gap-2 py-2 text-sm transition-colors hover:text-brand"
              >
                <span className="font-black text-fg">{stage.label}</span>
                <span className="text-xs font-semibold text-fg-muted">{stage.state}</span>
              </Link>
            </li>
          ))}
        </ul>

        {tournament.regularDone && tournament.groups.length > 0 ? (
          <div className="space-y-1 pt-2 text-xs font-semibold text-fg-muted">
            {tournament.groups.map((group) => (
              <p key={group.label}>
                <span className="font-black text-fg">{group.label}:</span>{" "}
                {names(group.riderIds).map((rider) => rider.lastName).join(", ")}
              </p>
            ))}
          </div>
        ) : null}
      </section>

      {tournament.started ? (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-[11px] font-black tracking-wider text-fg-faint uppercase">
            {tournament.complete ? "Result" : "Standings so far"}
          </h2>
          <ol className="pt-1">
            {tournament.standings.slice(0, 4).map((row) => (
              <li key={row.riderId}>
                <Link
                  href={riderHref(params, row.riderId)}
                  scroll={false}
                  className="flex items-center gap-2 py-1.5 text-sm transition-colors hover:text-brand"
                >
                  <span className="w-5 text-center text-xs font-black text-fg-muted">{row.place}</span>
                  <span className="min-w-0 flex-1 truncate font-black text-fg">
                    {row.firstName} {row.lastName}
                  </span>
                  <span className="rounded-lg bg-brand px-2 py-0.5 text-xs font-black text-brand-foreground">
                    {row.total} pts
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-line p-4 text-center text-sm font-semibold text-fg-muted">
          This tournament has not been ridden yet. See the{" "}
          <Link
            href={buildTournamentHref(params, { tab: "riders" })}
            className="font-bold text-brand hover:underline"
          >
            riders
          </Link>{" "}
          and the{" "}
          <Link
            href={buildTournamentHref(params, { tab: "heats" })}
            className="font-bold text-brand hover:underline"
          >
            heats
          </Link>
          ; results will show up here.
        </section>
      )}
    </div>
  );
}