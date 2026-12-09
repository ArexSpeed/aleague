import Link from "next/link";

import { TeamLogo } from "@/components/data/team-logo";
import { cn } from "@/lib/utils";
import type { TeamEventSlotView } from "@/sports/speedway/api/team-event";

/** One nation (or an open place) of a multi-nation match. A nation opens in the aside. */
export function EventSlot({
  slot,
  href,
  className,
}: {
  slot: TeamEventSlotView;
  /** Null = not a link (open place). */
  href: string | null;
  className?: string;
}) {
  const content = (
    <>
      {slot.code && slot.color ? (
        <TeamLogo color={slot.color} icon={slot.code} className="size-8 text-sm sm:size-9" />
      ) : (
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-line text-xs font-black text-fg-faint sm:size-9"
        >
          ?
        </span>
      )}
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-sm font-black tracking-tight text-fg uppercase group-hover:text-brand">
          {slot.name}
        </span>
        {slot.caption ? (
          <span className="truncate text-[11px] font-bold text-fg-faint uppercase">{slot.caption}</span>
        ) : null}
      </span>
    </>
  );
  const layout = cn("group flex min-w-0 items-center gap-2", className);

  if (!href) return <div className={layout}>{content}</div>;
  return (
    <Link href={href} scroll={false} className={layout}>
      {content}
    </Link>
  );
}