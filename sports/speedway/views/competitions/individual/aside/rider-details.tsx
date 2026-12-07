import Link from "next/link";
import type { ReactNode } from "react";

import { teamPath } from "@/lib/paths";
import type { RiderPanelData } from "./types";

const SKILLS = [
  ["strength", "Strength"],
  ["technique", "Technique"],
  ["fighting", "Fighting"],
  ["reflex", "Reflex"],
  ["condition", "Condition"],
] as const;

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <dt className="font-semibold text-fg-muted">{label}</dt>
      <dd className="truncate font-bold">{value}</dd>
    </div>
  );
}

/** Panel tab "Details": who the rider is, then the skills. */
export function RiderDetails({ rider }: { rider: RiderPanelData }) {
  return (
    <div className="space-y-3">
      <dl className="space-y-1.5">
        <Line label="Age" value={rider.age} />
        <Line label="Nation" value={rider.nation.name} />
        <Line
          label="Club"
          value={
            <Link href={teamPath("speedway", rider.club.id)} className="text-brand hover:underline">
              {rider.club.name}
            </Link>
          }
        />
      </dl>

      <section className="border-t border-line pt-2.5">
        <h3 className="mb-2 text-xs font-bold text-fg">Skills</h3>
        <dl className="space-y-1.5">
          {SKILLS.map(([key, label]) => (
            <Line key={key} label={label} value={rider.skills[key]} />
          ))}
        </dl>
      </section>
    </div>
  );
}