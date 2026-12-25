import { SKILL_FIELDS } from "@/sports/speedway/types/rider-ratings";
import type { RiderSkills as Skills } from "@/sports/speedway/types/league";
import { getSkillAverage } from "@/sports/speedway/views/competitions/shared/stats/riders-columns";

/** Panel tab "Skills": the five skills of the selected season and their average. */
export function RiderSkills({ skills }: { skills: Skills }) {
  return (
    <div className="border-line bg-surface space-y-2 rounded-2xl border p-3">
      {SKILL_FIELDS.map((field) => (
        <div key={field.key} className="flex items-center gap-2">
          <span className="text-fg-muted w-20 shrink-0 text-xs font-semibold">{field.name}</span>
          <div className="bg-surface-hover h-2.5 flex-1 overflow-hidden rounded-full">
            <div
              className="bg-brand h-full rounded-full"
              style={{ width: `${Math.min(100, skills[field.key])}%` }}
            />
          </div>
          <span className="text-fg w-7 shrink-0 text-right text-xs font-black">
            {skills[field.key]}
          </span>
        </div>
      ))}
      <div className="border-line text-fg flex justify-between border-t pt-2 text-xs font-bold">
        <span>Average</span>
        <span className="text-brand">{getSkillAverage(skills).toFixed(1)}</span>
      </div>
    </div>
  );
}
