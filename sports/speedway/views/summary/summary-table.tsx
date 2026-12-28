import { cn } from "@/lib/utils";
import {
  SUMMARY_SECTIONS,
  type CompetitionStatus,
} from "@/sports/speedway/sim/season-summary/status";

/** A row with the medalist ids already turned into names. */
export type SummaryRow = Omit<CompetitionStatus, "medals"> & { medals: [string, string, string] };

const MEDALS = ["Gold", "Silver", "Bronze"] as const;

const STATES: Record<SummaryRow["state"], { label: string; className: string }> = {
  "not-started": { label: "Not started", className: "text-fg-faint" },
  "in-progress": { label: "In progress", className: "text-fg-muted" },
  finished: { label: "Finished", className: "text-win" },
  check: { label: "Check places", className: "text-brand" },
};

export function SummaryTable({ rows }: { rows: SummaryRow[] }) {
  return (
    <div className="flex flex-col gap-5 pb-4">
      {SUMMARY_SECTIONS.map((section) => (
        <section key={section}>
          <h2 className="text-fg-muted mb-1 text-xs font-extrabold tracking-wide uppercase">
            {section}
          </h2>
          <table className="w-full table-fixed text-sm">
            <thead>
              <tr className="border-line text-fg-faint border-b text-left text-xs">
                <th className="py-1.5 pr-2 font-bold">Competition</th>
                <th className="w-32 py-1.5 pr-2 font-bold">Progress</th>
                {MEDALS.map((medal) => (
                  <th key={medal} className="hidden py-1.5 pr-2 font-bold lg:table-cell">
                    {medal}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((row) => row.section === section)
                .map((row) => (
                  <tr key={row.id} className="border-line border-b align-top last:border-0">
                    <td className="py-2 pr-2 font-bold">
                      {row.name}
                      {/* Below lg the medalists sit under the name. */}
                      {MEDALS.map((medal, i) =>
                        row.medals[i] ? (
                          <span
                            key={medal}
                            className="text-fg-muted block text-xs font-normal lg:hidden"
                          >
                            {i + 1}. {row.medals[i]}
                          </span>
                        ) : null,
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      <span className="block tabular-nums">
                        {row.played}/{row.total} {row.unit}
                      </span>
                      <span className={cn("block text-xs font-bold", STATES[row.state].className)}>
                        {STATES[row.state].label}
                      </span>
                    </td>
                    {MEDALS.map((medal, i) => (
                      <td key={medal} className="hidden py-2 pr-2 lg:table-cell">
                        {row.medals[i] || "–"}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
