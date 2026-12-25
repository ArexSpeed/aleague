"use client";

import { SkillBadge } from "@/components/data/skill-badge";
import type { Column } from "@/components/table/columns";
import { PersonName, PositionBadge } from "@/components/table/row-lead";
import { TableHeader } from "@/components/table/table-header";
import { TableRow } from "@/components/table/table-row";
import type { MatchRider, MatchTeam, Side } from "@/sports/speedway/types/match";
import { SideHeader } from "../tabs/squads/side-header";
import { useLineup, useResolvedSquad } from "./lineup-provider";
import { matchCapabilities, SIM_UNAVAILABLE_HINT } from "@/sports/speedway/sim/match-capabilities";
import { useIsOwner } from "@/components/auth/owner-context";

const HIGH_SKILL = 92;

const skill = (
  id: string,
  header: string,
  title: string,
  get: (r: MatchRider) => number,
): Column<MatchRider> => ({
  id,
  header,
  title,
  width: "w-7 text-center sm:w-9",
  cell: (r) => <SkillBadge value={get(r)} highlight={get(r) >= HIGH_SKILL} />,
});

const COLUMNS: Column<MatchRider>[] = [
  skill("s", "S", "Strength", (r) => r.skills.strength),
  skill("t", "T", "Technique", (r) => r.skills.technique),
  skill("f", "F", "Fighting", (r) => r.skills.fighting),
  skill("r", "R", "Reflex", (r) => r.skills.reflex),
  skill("c", "C", "Condition", (r) => r.skills.condition),
  {
    id: "avg",
    header: "AVG",
    title: "Average per heat",
    width: "w-10 text-center sm:w-12",
    emphasis: true,
    cell: (r) => r.avgHeat.toFixed(2),
  },
];

/** Squad of a match that has not been played: skills table, tap a row to change the rider. */
export function LineupEditor({
  side,
  team,
  squad,
}: {
  side: Side;
  team: MatchTeam;
  squad: MatchRider[];
}) {
  const { matchId, openSlot, canEdit } = useLineup();
  const isOwner = useIsOwner();
  const riders = useResolvedSquad(matchId, side, squad);
  const { editLineup: allowed } = matchCapabilities(matchId);

  return (
    <section className="border-line rounded-2xl border p-2">
      <SideHeader
        team={team}
        side={side}
        badge={
          canEdit ? (
            <span className="text-brand text-[11px] font-bold">Tap to change</span>
          ) : allowed && !isOwner ? (
            <span className="text-fg-faint text-[11px] font-bold">Sign in to edit</span>
          ) : (
            <span className="text-fg-faint text-[11px] font-bold" title={SIM_UNAVAILABLE_HINT}>
              Locked
            </span>
          )
        }
      />
      <TableHeader
        columns={COLUMNS}
        lead={
          <>
            <span className="w-6 text-center font-bold sm:w-7">#</span>
            <span>Rider</span>
          </>
        }
      />
      <ol className="px-1 pb-1">
        {riders.map((rider, index) => (
          <TableRow
            key={`${side}:${index + 1}:${rider.id}`}
            item={rider}
            columns={COLUMNS}
            lead={
              <>
                <PositionBadge value={rider.number} className="bg-fg/5 text-fg-muted font-black" />
                <PersonName first={rider.firstName} last={rider.lastName} />
              </>
            }
            onClick={
              canEdit
                ? () => openSlot({ type: "squad", side, number: index + 1, currentId: rider.id })
                : undefined
            }
          />
        ))}
      </ol>
    </section>
  );
}
