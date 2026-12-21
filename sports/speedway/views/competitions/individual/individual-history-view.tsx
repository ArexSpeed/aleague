import Link from "next/link";

import { POINTS_COLUMN_WIDTH, type Column } from "@/components/table/columns";
import { PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import { matchPath } from "@/lib/paths";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import type { SportId } from "@/sports/types";
import type {
  CompetitionHistory,
  HistoryIndividualRow,
} from "@/sports/speedway/api/competition-history";
import { IndividualToolbar } from "./individual-toolbar";
import type { IndividualParams } from "./search-params";

const POINTS_WIDTH = "w-7 text-center sm:w-9";

/** `prefix` is T for a national cycle (tournaments) and R for the Grand Prix (rounds). */
function columnsFor(rounds: number, prefix: "T" | "R"): Column<HistoryIndividualRow>[] {
  return [
    ...Array.from({ length: rounds }, (_, i): Column<HistoryIndividualRow> => ({
      id: `r${i + 1}`,
      header: `${prefix}${i + 1}`,
      title: `${prefix === "T" ? "Tournament" : "Round"} ${i + 1} points`,
      cell: (row) => row.perRound[i] ?? "–",
      width: POINTS_WIDTH,
    })),
    {
      id: "total",
      header: "Pts",
      title: "Points",
      cell: (row) => row.points,
      width: POINTS_COLUMN_WIDTH,
      emphasis: true,
    },
  ];
}

/** Id of tournament `number` of a cycle (T1..) or of a Grand Prix round (R1..), as every season saves it. */
function tournamentId(params: IndividualParams, number: number) {
  return params.country === "gp"
    ? `individual-gp-${params.division}-r${number}`
    : `individual-country-${params.country}-${params.division}-t${number}`;
}

/** One card per tournament with its podium (from the places in the table); it opens that tournament. */
function TournamentList({
  rows,
  params,
  sport,
  prefix,
}: {
  rows: HistoryIndividualRow[];
  params: IndividualParams;
  sport: SportId;
  prefix: "T" | "R";
}) {
  const count = rows[0]?.perRound.length ?? 0;
  return (
    <section className="px-1 pt-3 pb-3">
      <h2 className="text-fg-faint px-1 pb-1.5 text-[11px] font-black tracking-wider uppercase">
        {prefix === "T" ? "Tournaments" : "Rounds"}
      </h2>
      <ul className="space-y-1.5">
        {Array.from({ length: count }, (_, index) => {
          const podium = [1, 2, 3].flatMap((place) => {
            const row = rows.find((item) => item.places[index] === place);
            return row ? [{ place, name: row.rider.name }] : [];
          });
          return (
            <li key={index}>
              <Link
                href={matchPath(
                  sport,
                  historyMatchId(params.season, tournamentId(params, index + 1)),
                )}
                className="border-line bg-surface hover:bg-surface-hover block rounded-2xl border px-3 py-2 transition-colors"
              >
                <span className="text-fg text-sm font-black">
                  {prefix === "T" ? "Tournament" : "Round"} {index + 1}
                </span>
                <span className="text-fg-muted mt-0.5 block text-xs font-semibold">
                  {podium.map((item) => `${item.place}. ${item.name}`).join(" · ") || "–"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * History tab of Individual: the final table of a national cycle or of the Grand Prix of a finished
 * season, and its tournaments (each opens that tournament of the season, read only). Riders are
 * shown as they were at the end of that season. Table rows are not links: the rider panel shows the
 * current season. The Grand Prix qualifier (GPE) is not in the archive.
 */
export function IndividualHistoryView({
  history,
  params,
  prefix,
  sport,
}: {
  history: CompetitionHistory | null;
  params: IndividualParams;
  prefix: "T" | "R";
  sport: SportId;
}) {
  if (!history || history.individual.length === 0) {
    return (
      <p className="text-fg-faint p-4 text-center text-sm font-semibold">
        No data for this competition in this season
      </p>
    );
  }

  const columns = columnsFor(history.individual[0]?.perRound.length ?? 0, prefix);

  return (
    <div className="mt-1 min-w-0">
      <IndividualToolbar params={params} withSchedule={false} />

      <div className="bg-main sticky top-0 z-10">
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
        {history.individual.map((row) => (
          <TableRow
            key={row.rider.id}
            item={row}
            columns={columns}
            density={params.view}
            detail={
              <>
                Places: {row.places.map((place) => place ?? "–").join(" · ")}
                {row.wins > 0 ? ` · ${row.wins} ${row.wins === 1 ? "win" : "wins"}` : ""}
              </>
            }
            lead={
              <>
                <PositionBadge value={row.pos} className={podiumBadgeClass(row.pos)} />
                <RowName
                  primary={row.rider.name}
                  secondary={`${row.rider.age} y/o · ${row.rider.club.short}`}
                />
              </>
            }
          />
        ))}
      </ol>

      <TournamentList rows={history.individual} params={params} sport={sport} prefix={prefix} />
    </div>
  );
}
