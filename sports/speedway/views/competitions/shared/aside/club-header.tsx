type ClubHeaderProps = { name: string; short: string; color: string; icon: string };

/** Club header of the aside. MasterDetail draws the close button, so the right side stays free. */
export function ClubHeader({ name, short, color, icon }: ClubHeaderProps) {
  return (
    <header className="flex shrink-0 items-center gap-2.5 pr-9 pb-3">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm shadow-md ring-1 ring-white/20"
        style={{ backgroundColor: color }}
      >
        <span className="drop-shadow">{icon}</span>
      </span>
      <div className="flex min-w-0 flex-col">
        <h2 className="truncate text-base font-black tracking-wide text-fg uppercase sm:text-lg">{name}</h2>
        <span className="truncate text-[10px] font-bold text-fg-faint uppercase">{short}</span>
      </div>
    </header>
  );
}