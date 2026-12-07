import type { RiderPanelResult } from "./types";

/** One row per tournament, top to bottom; a tournament not ridden yet stays empty. */
export function RiderPointsChart({ results, max }: { results: RiderPanelResult[]; max: number }) {
  return (
    <section className="border-t border-line pt-2.5">
      <h3 className="mb-2 text-xs font-bold text-fg">Points / chart</h3>
      <ol className="space-y-1.5 rounded-2xl border border-line bg-surface p-2.5">
        {results.map((result) => (
          <li key={result.label} className="flex items-center gap-2">
            <span className="w-7 shrink-0 text-[11px] font-extrabold text-fg-faint">
              {result.label}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-hover">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${Math.min(100, ((result.points ?? 0) / max) * 100)}%` }}
              />
            </div>
            <span className="w-6 shrink-0 text-right text-[11px] font-bold text-fg">
              {result.points ?? "–"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}