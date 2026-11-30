import type { Column } from "@/components/table/columns";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import { ViewModeToggle } from "@/components/toggle/view-mode-toggle";
import type {
  RegioGroupOption,
  RegioGroupTableView,
  RegioTableView as RegioData,
  RegioTableViewRow as Row,
} from "@/sports/speedway/api/regio";
import { buildTournamentHref, type TournamentParams } from "../search-params";
import { RegioGroupFilter } from "./regio-group-filter";

const COLUMNS: Column<Row>[] = [
  { id: "games", header: "M", title: "Matches", cell: (r) => r.games },
  { id: "heats", header: "HP", title: "Heat points", cell: (r) => r.heatPoints },
  { id: "points", header: "Pts", title: "Match points (3-2-1-0)", cell: (r) => r.matchPoints, emphasis: true },
];

type Props = {
  params: TournamentParams;
  data: RegioData;
  groupOptions: RegioGroupOption[];
};

/** Table of Regio: one group (a list) or All (a card per group). Before the first match the order is the club numbers. */
export function RegioTableView({ params, data, groupOptions }: Props) {
  const single = data.groups.length === 1;

  return (
    <div className="mt-1 min-w-0">
      <RegioGroupFilter params={params} options={groupOptions} />

      <div className="flex shrink-0 items-center justify-end py-1.5">
        <ViewModeToggle value={params.view} hrefFor={(next) => buildTournamentHref(params, { view: next })} />
      </div>

      <div
        className={
          single ? "mx-auto max-w-xl" : "grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3"
        }
      >
        {data.groups.map((group) => (
          <GroupTable key={group.group} group={group} params={params} finalSize={data.finalSize} />
        ))}
      </div>
    </div>
  );
}

function GroupTable({
  group,
  params,
  finalSize,
}: {
  group: RegioGroupTableView;
  params: TournamentParams;
  finalSize: number;
}) {
  return (
    <section data-region="main" className="min-w-0 rounded-2xl border border-line bg-surface/40 p-2">
      <div className="mb-1 flex items-center justify-between px-1.5 pt-1">
        <h3 className="text-sm font-black tracking-tight text-fg uppercase">
          Group {group.group}
          <span className="ml-1.5 text-[11px] font-bold text-fg-muted">{group.regionName}</span>
        </h3>
        <span className="rounded-md border border-line bg-control px-2 py-0.5 text-[10px] font-bold text-fg-muted uppercase">
          {group.played}/{group.total}
        </span>
      </div>

      <TableHeader
        columns={COLUMNS}
        lead={
          <>
            <span className="w-6 text-center font-bold sm:w-7">#</span>
            <span>Team</span>
          </>
        }
      />

      <ol className="px-1 pb-1">
        {group.rows.flatMap((row) => {
          const item = (
            <TableRow
              key={row.clubId}
              item={row}
              columns={COLUMNS}
              href={buildTournamentHref(params, { team: row.clubId })}
              selected={params.team === row.clubId}
              density={params.view}
              lead={
                <>
                  <PositionBadge
                    value={row.place}
                    className={
                      group.played > 0 && row.qualifies
                        ? podiumBadgeClass(row.place)
                        : "bg-chip text-chip-foreground font-semibold"
                    }
                  />
                  <ColorDot color={row.color} />
                  <RowName primary={row.name} secondary={row.subName} />
                  <span
                    title="Club number in the group"
                    className="shrink-0 rounded-md bg-fg/5 px-1.5 py-0.5 text-[10px] font-bold text-fg-faint"
                  >
                    #{row.number}
                  </span>
                </>
              }
            />
          );
          // The line after the last club that reaches the final.
          return row.place === finalSize
            ? [
                item,
                <li
                  key={`cut-${group.group}`}
                  aria-hidden
                  title="Reaches the final"
                  className="mx-1 mb-1 border-t border-dashed border-win/60"
                />,
              ]
            : [item];
        })}
      </ol>
    </section>
  );
}