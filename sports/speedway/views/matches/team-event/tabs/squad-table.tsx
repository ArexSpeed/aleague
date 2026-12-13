import { TeamLogo } from "@/components/data/team-logo";
import type { Column } from "@/components/table/columns";
import { PersonName, PositionBadge } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import { cn } from "@/lib/utils";
import type {
  EventMatchView,
  EventRiderView,
  EventTeamView,
} from "@/sports/speedway/sim/team-event/view";
import { RunChip } from "../../match/shared/run-chip";
import { riderHref, type EventParams } from "../event-params";

const MIN_RUN_COLUMNS = 5;

const columnCount = (riders: readonly EventRiderView[]) =>
  Math.max(MIN_RUN_COLUMNS, ...riders.map((r) => r.runs.length));

function getColumns(count: number): Column<EventRiderView>[] {
  return [
    ...Array.from({ length: count }, (_, i): Column<EventRiderView> => ({
      id: `run-${i + 1}`,
      header: i + 1,
      width: "w-6 text-center sm:w-8",
      cell: (rider) => <RunChip run={rider.runs[i]} />,
    })),
    {
      id: "pts",
      header: "PTS",
      width: "w-10 text-center sm:w-12",
      emphasis: true,
      cell: (rider) => rider.points,
    },
  ];
}

/** Played match: one table per team/pair, run by run. Row click opens the rider in the aside. */
export function SquadTable({
  match,
  team,
  riders,
  points,
  winner,
  params,
}: {
  match: EventMatchView;
  team: EventTeamView;
  riders: EventRiderView[];
  points: number;
  winner: boolean;
  params: EventParams;
}) {
  const unit = match.matchFormat.startsWith("pairs") ? "Pair" : "Team";
  const columns = getColumns(columnCount(riders));

  return (
    <section className="rounded-2xl border border-line p-2">
      <header className="flex items-center gap-3 px-2 py-2">
        <TeamLogo color={team.color} icon={team.code} className="size-8 text-sm" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-black text-fg uppercase">{team.name}</span>
          <span className="block text-[11px] font-bold text-fg-faint uppercase">
            {unit} {team.label}
          </span>
        </span>
        <span
          className={cn(
            "shrink-0 rounded-lg px-2.5 py-1 text-xs font-black",
            winner ? "bg-brand text-brand-foreground" : "bg-fg/10 text-fg",
          )}
        >
          {points} pts
        </span>
      </header>
      <TableHeader
        columns={columns}
        lead={
          <>
            <span className="w-6 text-center font-bold sm:w-7">#</span>
            <span>Rider</span>
          </>
        }
      />
      <ol className="px-1 pb-1">
        {riders.map((rider) => (
          <TableRow
            key={rider.riderId}
            item={rider}
            columns={columns}
            href={riderHref(params, rider.riderId)}
            selected={params.rider === rider.riderId}
            lead={
              <>
                <PositionBadge value={rider.number} className="bg-fg/5 font-black text-fg-muted" />
                <PersonName first={rider.firstName} last={rider.lastName} />
              </>
            }
          />
        ))}
      </ol>
    </section>
  );
}
