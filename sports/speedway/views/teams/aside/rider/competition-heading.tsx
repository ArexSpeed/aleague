/** Short badge in place of a league logo, then the competition name. */
export function CompetitionHeading({
  badge,
  label,
  note,
}: {
  badge: string;
  label: string;
  note?: string;
}) {
  return (
    <div className="mb-1.5 flex items-center gap-2">
      <span className="bg-brand text-brand-foreground flex h-5 min-w-8 items-center justify-center rounded-md px-1 text-[10px] font-black">
        {badge}
      </span>
      <h3 className="text-fg truncate text-xs font-bold tracking-wider uppercase">{label}</h3>
      {note ? (
        <span className="text-brand ml-auto shrink-0 text-[10px] font-bold">{note}</span>
      ) : null}
    </div>
  );
}

export function EmptyPanel({ text }: { text: string }) {
  return <p className="text-fg-faint px-1 py-4 text-center text-xs font-semibold">{text}</p>;
}
