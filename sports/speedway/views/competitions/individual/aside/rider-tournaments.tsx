import type { Column } from "@/components/table/columns";
import { PositionBadge, podiumBadgeClass } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type { RiderPanelResult } from "./types";

const WIDTH = "flex w-10 justify-center";

const placeColumn: Column<RiderPanelResult> = {
  id: "place",
  header: "Place",
  title: "Place in the tournament",
  cell: (result) =>
    result.place === null ? (
      "–"
    ) : (
      <PositionBadge value={result.place} className={podiumBadgeClass(result.place)} />
    ),
  width: WIDTH,
};

const scoreColumn: Column<RiderPanelResult> = {
  id: "score",
  header: "Score",
  title: "Heat points",
  cell: (result) => result.score ?? "–",
  width: WIDTH,
};

const pointsColumn: Column<RiderPanelResult> = {
  id: "points",
  header: "Pts",
  title: "Points in the classification",
  cell: (result) => result.points ?? "–",
  width: "w-8 text-center",
  emphasis: true,
};

/** Panel tab "Tournaments": place and points of every tournament, "Score" only where it differs. */
export function RiderTournaments({ results }: { results: RiderPanelResult[] }) {
  const withScore = results.some((result) => result.score !== undefined);
  const columns = [placeColumn, ...(withScore ? [scoreColumn] : []), pointsColumn];

  return (
    <div>
      <TableHeader columns={columns} lead={<span>#</span>} />
      <ol>
        {results.map((result) => (
          <TableRow
            key={result.label}
            item={result}
            columns={columns}
            href={result.href ?? undefined}
            lead={
              <span className="flex h-7 items-center pl-1.5 text-xs font-extrabold text-fg">
                {result.label}
              </span>
            }
          />
        ))}
      </ol>
    </div>
  );
}