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

const HIGH_SKILL = 92;

const skill = (id: string, header: string, title: string, get: (r: MatchRider) => number): Column<MatchRider> => ({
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
  const { matchId, openSlot } = useLineup();
  const riders = useResolvedSquad(matchId, side, squad);
  const { editLineup } = matchCapabilities(matchId);

  return (
    <section className="rounded-2xl border border-line p-2">
      <SideHeader
        team={team}
        side={side}
        badge={
          editLineup ? (
            <span className="text-[11px] font-bold text-brand">Tap to change</span>
          ) : (
            <span className="text-[11px] font-bold text-fg-faint" title={SIM_UNAVAILABLE_HINT}>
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
                <PositionBadge value={rider.number} className="bg-fg/5 font-black text-fg-muted" />
                <PersonName first={rider.firstName} last={rider.lastName} />
              </>
            }
            onClick={
              editLineup
                ? () => openSlot({ type: "squad", side, number: index + 1, currentId: rider.id })
                : undefined
            }
          />
        ))}
      </ol>
    </section>
  );
}

