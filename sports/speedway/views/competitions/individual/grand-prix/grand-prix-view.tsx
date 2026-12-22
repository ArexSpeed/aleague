import { matchHref } from "@/sports/speedway/api/match-links";
import Link from "next/link";
import type { ReactNode } from "react";

import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import {
  getGpeTable,
  getGrandPrixFixtures,
  getGrandPrixTable,
  type GpeTableRow,
  type GpeTableView,
  type GrandPrixFixtureView,
  type GrandPrixTableRow,
  type GrandPrixTableView,
} from "@/sports/speedway/api/grand-prix";
import type { IndividualTournamentStatus } from "@/sports/speedway/api/individual";
import { IndividualToolbar } from "../individual-toolbar";
import { GrandPrixSimBar } from "../individual-sim-bar";
import { buildIndividualHref, type IndividualParams } from "../search-params";

const POINTS_WIDTH = "w-7 text-center sm:w-9";
const STATUS_LABEL: Record<IndividualTournamentStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  finished: "Finished",
};

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1 rounded-xl border border-line bg-control px-3 py-2 text-xs font-semibold text-fg-muted">
      {children}
    </p>
  );
}

function seasonColumns(rounds: number): Column<GrandPrixTableRow>[] {
  return [
    ...Array.from({ length: rounds }, (_, i) => ({
      id: `r${i + 1}`,
      header: `R${i + 1}`,
      title: `Round ${i + 1} points`,
      cell: (row: GrandPrixTableRow) => row.perRound[i] ?? "–",
      width: POINTS_WIDTH,
    })),
    {
      id: "total",
      header: "Pts",
      title: "Season points",
      cell: (row: GrandPrixTableRow) => row.total,
      width: POINTS_COLUMN_WIDTH,
      emphasis: true,
    },
  ];
}

function GrandPrixTable({ view, params }: { view: GrandPrixTableView; params: IndividualParams }) {
  if (!view.field.ready) return <Note>{view.field.reason}</Note>;
  const columns = seasonColumns(view.rounds);
  const started = view.played.length > 0;

  return (
    <div>
      <Note>
        {view.field.stored
          ? "The 16 riders are fixed for the whole season."
          : "Preview of the field. It is frozen when round 1 starts."}
      </Note>
      <div className="sticky top-0 z-10 bg-main">
        <TableHeader
          columns={columns}
          lead={
            <>
              <span className="w-6 text-center font-bold sm:w-7">#</span>
              <span>Rider</span>
            </>
          }
        />
      </div>
      <ol className="px-1 pb-1">
        {view.rows.map((row) => (
          <TableRow
            key={row.riderId}
            item={row}
            columns={columns}
                        href={buildIndividualHref(params, { rider: row.riderId })}
            selected={params.rider === row.riderId}
            density={params.view}
            lead={
              <>
                <PositionBadge
                  value={started ? row.rank : "–"}
                  className={
                    started
                      ? podiumBadgeClass(row.rank)
                      : "bg-chip text-chip-foreground font-semibold opacity-50"
                  }
                />
                <RowName primary={row.name} secondary={`${row.nation} · ${row.source}`} />
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}

const gpeColumns: Column<GpeTableRow>[] = [
  {
    id: "total",
    header: "Pts",
    title: "Points after the 20 heats",
    cell: (row) => row.total,
    width: POINTS_COLUMN_WIDTH,
    emphasis: true,
  },
];

function GpeTable({ view, params }: { view: GpeTableView; params: IndividualParams }) {
  if (!view.available) return <Note>{view.reason}</Note>;
  const note = !view.started
    ? "The 16 riders are the 2nd and 3rd of the national cycles. The best of them go to the GP."
    : view.advancing === null
      ? view.complete
        ? "Finished. The GP field is built from this table when round 1 starts."
        : "Provisional table."
      : `The best ${view.advancing} of this table ride the GP.`;

  return (
    <div>
      <Note>{note}</Note>
      <div className="sticky top-0 z-10 bg-main">
        <TableHeader
          columns={gpeColumns}
          lead={
            <>
              <span className="w-6 text-center font-bold sm:w-7">#</span>
              <span>Rider</span>
            </>
          }
        />
      </div>
      <ol className="px-1 pb-1">
        {view.rows.map((row) => (
          <TableRow
            key={row.riderId}
            item={row}
            columns={gpeColumns}
            density={params.view}
            lead={
              <>
                <PositionBadge
                  value={view.started ? row.place : "–"}
                  className={
                    view.started
                      ? podiumBadgeClass(row.place)
                      : "bg-chip text-chip-foreground font-semibold opacity-50"
                  }
                />
                <RowName
                  primary={row.name}
                  secondary={row.advances ? `${row.nation} · Qualified for the GP` : row.nation}
                />
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}

const keep = (fixture: GrandPrixFixtureView, schedule: IndividualParams["schedule"]) => {
  if (schedule === "upcoming") return fixture.status !== "finished";
  if (schedule === "recent") return fixture.status !== "not-started";
  return true;
};

function Fixtures({ fixtures, params }: { fixtures: GrandPrixFixtureView[]; params: IndividualParams }) {
  const shown = fixtures.filter((fixture) => keep(fixture, params.schedule));
  if (shown.length === 0) {
    return <p className="p-4 text-center text-sm font-semibold text-fg-faint">No tournaments here</p>;
  }

  return (
    <ul className="space-y-1.5 px-1 pb-1">
      {shown.map((fixture) => (
        <li key={fixture.id}>
          {fixture.available ? (
            <Link
              href={matchHref(fixture.id)}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3 py-3 transition-colors hover:bg-surface-hover"
            >
              <FixtureCard fixture={fixture} params={params} />
            </Link>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3 py-3 opacity-60">
              <FixtureCard fixture={fixture} params={params} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function FixtureCard({ fixture, params }: { fixture: GrandPrixFixtureView; params: IndividualParams }) {
  return (
    <>
      <div className="min-w-0">
        <p className="text-sm font-bold">
          {fixture.title}
          {fixture.venue ? (
            <span className="font-semibold text-fg-muted">
              {" · "}{fixture.venue.name}{fixture.venue.city ? `, ${fixture.venue.city}` : ""}
            </span>
          ) : null}
        </p>
        {params.view === "detailed" ? (
          <>
            <p className="text-xs font-semibold text-fg-muted">
              {fixture.heatsPlayed} / {fixture.heatsTotal} heats
              {fixture.winner ? ` · Winner: ${fixture.winner}` : ""}
            </p>
            {fixture.leaders.length > 0 ? (
              <p className="truncate text-xs text-fg-faint">
                {fixture.leaders.map((leader) => `${leader.name} ${leader.total}`).join(" · ")}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
      <span className="shrink-0 rounded-md bg-fg/5 px-2 py-1 text-[11px] font-bold text-fg-muted">
        {fixture.available ? STATUS_LABEL[fixture.status] : "Not available yet"}
      </span>
    </>
  );
}

export async function GrandPrixView({
  field,
  params,
  table,
}: {
  field: "gpe" | "gp";
  params: IndividualParams;
  /** Loaded by the page for the GP (the aside needs it too), null for the GPE. */
  table: GrandPrixTableView | null;
}) {
  if (params.tab === "table") {
    return (
      <div className="mt-1 min-w-0">
        <IndividualToolbar params={params} withSchedule={false} />
               {table ? (
          <GrandPrixTable view={table} params={params} />
        ) : (
          <GpeTable view={await getGpeTable(params.division)} params={params} />
        )}
      </div>
    );
  }

  if (params.tab === "fixtures") {
    const all = await getGrandPrixFixtures(params.division);
    return (
      <div className="mt-1 min-w-0">
        <IndividualToolbar params={params} withSchedule />
        <GrandPrixSimBar
          fixtures={all.filter((fixture) => fixture.stage === field)}
          division={params.division}
        />
        <Fixtures fixtures={all.filter((fixture) => fixture.stage === field)} params={params} />
      </div>
    );
  }
  return null;
}
