import { notFound } from "next/navigation";
import { Suspense } from "react";

import { HomeTabs } from "@/components/layout/home-tabs";
import { ScrollArea } from "@/components/layout/scroll-area";
import { isOwner } from "@/lib/auth/owner";
import type { SportViewProps } from "@/sports/types";
import { CLUB_BY_REF, NATIONS, RIDER_BY_ID } from "@/sports/speedway/data/season";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { seasonNumber } from "@/sports/speedway/data/current-season";
import { canUndoSeasonStart } from "@/sports/speedway/sim/season-change/undo";
import { readRecordsByPrefix, readSummaries } from "@/sports/speedway/sim/results-store";
import {
  buildSeasonStatus,
  type CompetitionStatus,
} from "@/sports/speedway/sim/season-summary/status";
import { readClosedSeasons, readSeasonStatus } from "@/sports/speedway/sim/season-store";

import { EndSeasonButton } from "./end-season-button";
import { NextSeasonPreview } from "./next-season-preview";
import { StartSeasonButton } from "./start-season-button";
import { UndoSeasonButton } from "./undo-season-button";
import { SummaryTable, type SummaryRow } from "./summary-table";

/** Speedway > Home > Summary (owner only): progress and medalists of the current season. */
export function SummaryView(props: SportViewProps) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <SummaryContent {...props} />
    </Suspense>
  );
}

function nameOf(scope: CompetitionStatus["scope"], id: string): string {
  if (scope === "club") return CLUB_BY_REF.get(id)?.fullName ?? id;
  if (scope === "nation") return NATIONS.find((nation) => nation.code === id)?.name ?? id;
  const rider = RIDER_BY_ID.get(id);
  return rider ? `${rider.firstName} ${rider.lastName}` : id;
}

async function SummaryContent({ sport }: SportViewProps) {
  if (!(await isOwner())) notFound();

  const [matches, events, individual] = await Promise.all([
    readSummaries(),
    readRecordsByPrefix("event-"),
    readRecordsByPrefix("individual-"),
  ]);
  const competitions = buildSeasonStatus({
    matches,
    records: Object.fromEntries([...events, ...individual]),
  });
  const rows: SummaryRow[] = competitions.map(({ medals, ...competition }) => {
    const names = (ids: string[]) => ids.map((id) => nameOf(competition.scope, id)).join(", ");
    return { ...competition, medals: [names(medals[0]), names(medals[1]), names(medals[2])] };
  });
  const finished = rows.filter((row) => row.state === "finished").length;
  const closed = (await readSeasonStatus()) === "closed";
  // A closed season with a saved History can be followed by the next one.
  const canStart = closed && (await readClosedSeasons()).includes(seasonNumber(CURRENT_SEASON_ID));
  const canUndo = !closed && finished === 0 && (await canUndoSeasonStart());
  const nextLabel = `Season ${Number(seasonNumber(CURRENT_SEASON_ID)) + 1}`;
  const label = CURRENT_SEASON_ID.replace("season-", "Season ");

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3 md:p-4">
      <HomeTabs sport={sport} active="summary" />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">
          {label} · {finished}/{rows.length} finished{closed ? " · Season closed" : ""}
        </p>
        {!closed && finished === rows.length ? <EndSeasonButton label={label} /> : null}
        {canStart ? <StartSeasonButton label={nextLabel} /> : null}
        {canUndo ? <UndoSeasonButton label={label} /> : null}
      </div>
      <ScrollArea>
        {canStart ? (
          <Suspense
            fallback={<p className="p-2 text-sm font-semibold opacity-60">Building preview…</p>}
          >
            <NextSeasonPreview />
          </Suspense>
        ) : null}
        <SummaryTable rows={rows} />
      </ScrollArea>
    </div>
  );
}
