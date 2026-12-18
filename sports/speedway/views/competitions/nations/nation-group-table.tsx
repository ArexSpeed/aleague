import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { ColorDot, PositionBadge, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type { NationGroupTableRow } from "@/sports/speedway/api/nations";
import { formatBilans } from "@/sports/speedway/views/competitions/shared/stats/format";

const POINTS_WIDTH = "w-7 text-center sm:w-9";
/** The first two of a group go to the semi-finals. */
const ADVANCING = 2;

/** What the table needs: the live rows and the History rows both have it. */
export type GroupTableRow = Pick<
  NationGroupTableRow,
  "code" | "name" | "color" | "pos" | "games" | "won" | "draw" | "lose" | "bilans" | "points"
>;

const COLUMNS: Column<GroupTableRow>[] = [
  { id: "games", header: "M", title: "Matches", cell: (r) => r.games },
  { id: "won", header: "W", title: "Wins", cell: (r) => r.won, className: "font-bold text-win" },
  { id: "draw", header: "D", title: "Draws", cell: (r) => r.draw },
  {
    id: "lost",
    header: "L",
    title: "Losses",
    cell: (r) => r.lose,
    className: "font-bold text-loss",
  },
  {
    id: "bilans",
    header: "+/-",
    title: "Small points balance",
    cell: (r) => formatBilans(r.bilans),
    width: POINTS_WIDTH,
  },
  {
    id: "points",
    header: "Pts",
    title: "Points",
    cell: (r) => r.points,
    width: POINTS_COLUMN_WIDTH,
    emphasis: true,
  },
];

export function NationGroupTable({
  rows,
  hrefFor,
}: {
  rows: GroupTableRow[];
  /** Without it the rows are not links (History). */
  hrefFor?: (code: string) => string;
}) {
  return (
    <div className="mb-2">
      <TableHeader
        columns={COLUMNS}
        lead={
          <>
            <span className="w-6 text-center font-bold sm:w-7">#</span>
            <span>Nation</span>
          </>
        }
      />
      <ol>
        {rows.map((row) => (
          <TableRow
            key={row.code}
            item={row}
            columns={COLUMNS}
            href={hrefFor?.(row.code)}
            lead={
              <>
                <PositionBadge
                  value={row.pos}
                  className={
                    row.pos <= ADVANCING
                      ? "bg-brand text-brand-foreground font-black"
                      : "bg-chip text-chip-foreground font-bold"
                  }
                />
                <ColorDot color={row.color} />
                <RowName primary={row.name} />
              </>
            }
          />
        ))}
      </ol>
    </div>
  );
}
