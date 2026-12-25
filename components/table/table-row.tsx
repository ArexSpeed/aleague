import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { DEFAULT_COLUMN_WIDTH, POINTS_COLUMN_WIDTH, type Column } from "./columns";

export type TableDensity = "compact" | "detailed";

type TableRowProps<T> = {
  item: T;
  columns: readonly Column<T>[];
  /** Left part: position/number badge, logo, name. Use the RowLead pieces. */
  lead: ReactNode;
  /** With href the row is a Link (e.g. opens a panel); without it a plain row. */
  href?: string;
  selected?: boolean;
  density?: TableDensity;
  /** Extra lines, rendered only in the "detailed" density. */
  detail?: ReactNode;
  /** Without href: the row becomes a button (e.g. opens a dialog). Use only from client code. */
  onClick?: () => void;
  /**
   * Control shown over the right end of the row (e.g. a menu). It stays outside the row link,
   * so the columns must leave an empty place for it.
   */
  action?: ReactNode;
};

const EMPHASIS =
  "flex h-6 items-center justify-center rounded-md bg-brand font-extrabold text-brand-foreground shadow-xs sm:h-7 sm:rounded-lg";

export function TableRow<T>({
  item,
  columns,
  lead,
  href,
  selected = false,
  density = "compact",
  detail,
  onClick,
  action,
}: TableRowProps<T>) {
  const className = cn(
    "group mb-1 block rounded-lg border-2 bg-surface px-1 py-1 transition-all duration-150",
    selected ? "border-brand shadow-md" : "border-transparent shadow-xs",
    (href || onClick) && !selected && "hover:bg-surface-hover",
  );

  const content = (
    <>
      <div className="flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-1 pr-1 sm:gap-2 sm:pr-2">{lead}</div>

        <div className="flex shrink-0 items-center gap-0.5 text-xs sm:gap-2">
          {columns.map((c) => (
            <span
              key={c.id}
              className={cn(
                c.width ?? (c.emphasis ? POINTS_COLUMN_WIDTH : DEFAULT_COLUMN_WIDTH),
                c.emphasis ? EMPHASIS : (c.className ?? "font-semibold text-fg"),
              )}
            >
              {c.cell(item)}
            </span>
          ))}
        </div>
      </div>

      {density === "detailed" && detail ? (
        <div className="mt-1 border-t border-line px-1 pt-1 text-[11px] text-fg-muted">
          {detail}
        </div>
      ) : null}
    </>
  );

  return (
    <li className={action ? "relative" : undefined}>
      {href ? (
        <Link
          href={href}
          scroll={false}
          aria-current={selected ? "true" : undefined}
          className={className}
        >
          {content}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(className, "w-full text-left")}>
          {content}
        </button>
      ) : (
        <div className={className}>{content}</div>
      )}
      {action ? (
        <span className="absolute top-1/2 right-1.5 flex -translate-y-1/2 justify-center">
          {action}
        </span>
      ) : null}
    </li>
  );
}