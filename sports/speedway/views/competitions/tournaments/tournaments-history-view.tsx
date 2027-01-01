import Link from "next/link";
import type { ReactNode } from "react";

import type { Column } from "@/components/table/columns";
import { matchPath } from "@/lib/paths";
import { historyMatchId } from "@/sports/speedway/sim/history-match-id";
import { ColorDot, PositionBadge, podiumBadgeClass, RowName } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type { CompetitionHistory, HistoryStage } from "@/sports/speedway/api/competition-history";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";

type StageRow = HistoryStage["rows"][number];

const COLUMNS: Column<StageRow>[] = [
  { id: "points", header: "Pts", title: "Heat points", cell: (r) => r.points, emphasis: true },
];

function SectionTitle({ children }: { children: string }) {
  return (
    <h3 className="text-fg-muted px-2 pt-4 pb-1 text-[11px] font-black tracking-wider uppercase">
      {children}
    </h3>
  );
}

/** One round group: r1-3 -> "Group 3", sf-1 -> "Semi-final 1", final -> "Final". */
function stageTitle(id: string): string {
  const [round, number] = id.split("-");
  if (round === "final") return "Final";
  if (round === "sf") return `Semi-final ${number ?? ""}`.trim();
  return `Group ${number ?? ""}`.trim();
}

/** Section the stage belongs to: r1 -> "Round 1", sf -> "Semi-finals", final -> "Final". */
function roundTitle(id: string): string {
  const round = id.split("-")[0] ?? id;
  if (round === "final") return "Final";
  if (round === "sf") return "Semi-finals";
  return round.startsWith("r") ? `Round ${round.slice(1)}` : round;
}

/** Link to the match of a stage in that season (read only). */
function MatchLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="text-brand mt-2 inline-block px-1.5 text-xs font-bold hover:underline"
    >
      Open match
    </Link>
  );
}

function StageCard({
  title,
  stage,
  hint,
  matchHref,
}: {
  title: string;
  stage: HistoryStage;
  hint?: string;
  matchHref?: string;
}) {
  return (
    <section
      data-region="main"
      className="border-line bg-surface/40 min-w-0 rounded-2xl border p-2"
    >
      <div className="mb-1 flex items-center justify-between px-1.5 pt-1">
        <h4 className="text-fg text-sm font-black tracking-tight uppercase">{title}</h4>
        {hint ? <span className="text-fg-muted text-[11px] font-bold">{hint}</span> : null}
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
        {stage.rows.map((row) => (
          <TableRow
            key={row.club.id}
            item={row}
            columns={COLUMNS}
            lead={
              <>
                <PositionBadge value={row.position} className={podiumBadgeClass(row.position)} />
                <ColorDot color={row.club.color} />
                <RowName
                  primary={row.club.name.split(" ")[0] ?? row.club.name}
                  secondary={row.club.subName}
                />
              </>
            }
          />
        ))}
      </ol>
      {matchHref ? <MatchLink href={matchHref} /> : null}
    </section>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">{children}</div>;
}

const EMPTY = (
  <p className="text-fg-faint p-4 text-center text-sm font-semibold">
    No data for this competition in this season
  </p>
);

/**
 * Pairs and Fours: the final places, then the result of every round group in the order it was ridden.
 * A group card opens its match of that season.
 */
export function TournamentsHistoryView({
  history,
  competition,
  season,
  sport,
}: {
  history: CompetitionHistory | null;
  competition: "pairs" | "fours" | "regio";
  season: HistorySeasonId;
  sport: string;
}) {
  if (!history) return EMPTY;

  // Stages keep the order they were ridden; group them under their round.
  const rounds: { title: string; stages: HistoryStage[] }[] = [];
  for (const stage of history.stages) {
    const title = roundTitle(stage.id);
    const last = rounds.at(-1);
    if (last?.title === title) last.stages.push(stage);
    else rounds.push({ title, stages: [stage] });
  }

  return (
    <div className="mt-1 min-w-0">
      <SectionTitle>Final classification</SectionTitle>
      <ol className="px-1 pb-1">
        {history.places.map((entry) => (
          <TableRow
            key={entry.team.id}
            item={entry}
            columns={[]}
            lead={
              <>
                <PositionBadge value={entry.place} className={podiumBadgeClass(entry.place)} />
                <ColorDot color={entry.team.color} />
                <RowName primary={entry.team.name} secondary={entry.team.subName} />
              </>
            }
          />
        ))}
      </ol>

      {rounds.map((round) => (
        <div key={round.title}>
          <SectionTitle>{round.title}</SectionTitle>
          <Grid>
            {round.stages.map((stage) => (
              <StageCard
                key={stage.id}
                title={stageTitle(stage.id)}
                stage={stage}
                matchHref={matchPath(
                  sport,
                  historyMatchId(season, `tournaments-${competition}-${stage.id}`),
                )}
              />
            ))}
          </Grid>
        </div>
      ))}
    </div>
  );
}

export const REGIO_GROUP_OPTIONS = [
  { value: "all", label: "All" },
  ...Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
];

/** Regio: the final of every group (or one group, from the Group filter); a card opens that final. `groups` is in group order, 1-8. */
export function RegioHistoryView({
  group,
  season,
  sport,
  filter,
  groups,
}: {
  /** "all" or a group number. */
  group: string;
  season: HistorySeasonId;
  sport: string;
  /** Group selector; each page builds its own links. */
  filter: ReactNode;
  groups: { group: number; history: CompetitionHistory | null }[];
}) {
  const shown = groups.filter((entry) => group === "all" || String(entry.group) === group);
  const cards = shown.flatMap((entry) => {
    const stage = entry.history?.stages.at(-1);
    return stage ? [{ group: entry.group, stage }] : [];
  });

  return (
    <div className="mt-1 min-w-0">
      {filter}
      {cards.length === 0 ? (
        EMPTY
      ) : (
        <div
          className={
            cards.length === 1
              ? "mx-auto max-w-xl"
              : "grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3"
          }
        >
          {cards.map((card) => (
            <StageCard
              key={card.group}
              title={`Group ${card.group}`}
              stage={card.stage}
              hint="Final"
              matchHref={matchPath(
                sport,
                historyMatchId(season, `tournaments-regio-${card.group}-final`),
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
