"use client";

import { useRouter } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type LinkSelectOption = { value: string; label: string; href: string };

type LinkSelectProps = {
  /** Accessible name of the select. */
  label: string;
  value: string;
  options: readonly LinkSelectOption[];
};

/** Select whose options are links: picking one navigates, so the choice lives in the URL. */
export function LinkSelect({ label, value, options }: LinkSelectProps) {
  const router = useRouter();
  const selected = options.find((option) => option.value === value);

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) router.replace(option.href, { scroll: false });
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={label}
        className="min-w-24 border-line bg-surface text-xs font-bold text-fg"
      >
        <SelectValue>{selected?.label}</SelectValue>
      </SelectTrigger>
      {/* bg-surface is translucent (a card on the arena), a popup needs the opaque popover colours. */}
      <SelectContent
        alignItemWithTrigger={false}
        align="start"
        className="w-max min-w-(--anchor-width) bg-popover text-popover-foreground ring-foreground/10"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="text-xs font-bold"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}