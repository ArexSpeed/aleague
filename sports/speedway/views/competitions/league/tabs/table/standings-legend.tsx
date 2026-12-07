const MEDALS = [
  { dot: "bg-rank-gold", label: "Champion" },
  { dot: "bg-rank-silver", label: "Runner-up" },
  { dot: "bg-rank-bronze", label: "3rd place" },
];

export function StandingsLegend({
  promotion,
  relegation,
}: {
  promotion: boolean;
  relegation: boolean;
}) {
  const items = [
    ...MEDALS,
    ...(promotion ? [{ dot: "ring-2 ring-win", label: "Promotion" }] : []),
    ...(relegation ? [{ dot: "bg-rank-relegation", label: "Relegation" }] : []),
  ];

  return (
    <ul className="mt-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-control px-3 py-2 text-[11px] font-semibold text-fg-muted shadow-xs backdrop-blur-xs">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className={`size-2.5 shrink-0 rounded-full shadow-xs ${item.dot}`} aria-hidden />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
