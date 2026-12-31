"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ListFilter } from "lucide-react";

import type { Metrics } from "@/components/toggle/metrics-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  STATS_QUERY_KEYS,
  countFilters,
  resolveSort,
  sortOptions,
  type ClubOption,
  type NumberKey,
  type StatsQuery,
} from "./stats-query";

type StatsFilterDialogProps = {
  query: StatsQuery;
  metrics: Metrics;
  clubs: ClubOption[];
  /** "Clubs" or, in nation competitions, "Nations". */
  clubLabel: string;
};

const RANGES: { label: string; min: NumberKey; max: NumberKey; step: string }[] = [
  { label: "Age", min: "ageMin", max: "ageMax", step: "1" },
  { label: "Points", min: "ptsMin", max: "ptsMax", step: "1" },
  { label: "AVH", min: "avhMin", max: "avhMax", step: "0.001" },
];

const ACTIVITY: { label: string; key: NumberKey }[] = [
  { label: "Min matches", key: "matchesMin" },
  { label: "Min heats", key: "heatsMin" },
];

const SKILLS: { label: string; title: string; key: NumberKey }[] = [
  { label: "S", title: "Strength", key: "strengthMin" },
  { label: "T", title: "Technique", key: "techniqueMin" },
  { label: "F", title: "Fighting", key: "fightingMin" },
  { label: "R", title: "Reflex", key: "reflexMin" },
  { label: "C", title: "Condition", key: "conditionMin" },
  { label: "AVG", title: "Average skill", key: "skillMin" },
];

/** Filter button of the Stats toolbar. Values are applied to the URL with "Apply". */
export function StatsFilterDialog({ query, metrics, clubs, clubLabel }: StatsFilterDialogProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<StatsQuery>(query);
  const count = countFilters(query);
  const selected = new Set(draft.clubs?.split(",").filter(Boolean));
  const { sort, dir } = resolveSort(draft, metrics);

  function change(next: boolean) {
    if (next) setDraft(query);
    setOpen(next);
  }

  function set(key: keyof StatsQuery, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleClub(id: string) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    set("clubs", [...next].join(","));
  }

  /** Replaces the stats params of the current URL, the rest of the URL stays. */
  function apply(next: StatsQuery) {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of STATS_QUERY_KEYS) {
      params.delete(key);
      const value = next[key]?.trim();
      if (value) params.set(key, value);
    }
    const search = params.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    setOpen(false);
  }

  const numberInput = (key: NumberKey, label: string, placeholder = "", step = "1") => (
    <Input
      type="number"
      inputMode="decimal"
      step={step}
      min={0}
      aria-label={label}
      placeholder={placeholder}
      value={draft[key] ?? ""}
      onChange={(event) => set(key, event.target.value)}
    />
  );

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger
        title="Filters"
        aria-label={count > 0 ? `Filters (${count} active)` : "Filters"}
        className={cn(
          "border-line flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-xs font-bold shadow-xs backdrop-blur-sm transition-colors",
          count > 0 ? "bg-brand text-brand-foreground" : "bg-control text-fg-faint hover:text-fg",
        )}
      >
        <ListFilter className="size-4" aria-hidden />
        {count > 0 ? <span aria-hidden>{count}</span> : null}
      </DialogTrigger>

      <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Filters</DialogTitle>
        </DialogHeader>

        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            apply(draft);
          }}
        >
          <div className="min-h-0 space-y-4 overflow-y-auto p-1">
            <Section title="Sort by">
              <div className="flex flex-wrap gap-1.5">
                {sortOptions(metrics).map((option) => (
                  <Chip
                    key={option.id}
                    active={sort === option.id}
                    onClick={() => set("sort", option.id)}
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5">
                <Chip
                  active={dir === "desc"}
                  onClick={() => setDraft((current) => ({ ...current, sort, dir: undefined }))}
                >
                  Descending
                </Chip>
                <Chip
                  active={dir === "asc"}
                  onClick={() => setDraft((current) => ({ ...current, sort, dir: "asc" }))}
                >
                  Ascending
                </Chip>
              </div>
            </Section>

            {RANGES.map((range) => (
              <Section key={range.label} title={range.label}>
                <div className="grid grid-cols-2 gap-2">
                  {numberInput(range.min, `${range.label} from`, "From", range.step)}
                  {numberInput(range.max, `${range.label} to`, "To", range.step)}
                </div>
              </Section>
            ))}

            <Section title="Activity">
              <div className="grid grid-cols-2 gap-2">
                {ACTIVITY.map((field) => (
                  <div key={field.key}>{numberInput(field.key, field.label, field.label)}</div>
                ))}
              </div>
            </Section>

            <Section title="Skills (minimum)">
              <div className="grid grid-cols-3 gap-2">
                {SKILLS.map((skill) => (
                  <label key={skill.key} title={skill.title} className="space-y-1">
                    <span className="text-muted-foreground text-xs font-bold">{skill.label}</span>
                    {numberInput(skill.key, `Minimum ${skill.title}`)}
                  </label>
                ))}
              </div>
            </Section>

            <Section title={clubLabel}>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {clubs.map((club) => (
                  <Chip
                    key={club.id}
                    active={selected.has(club.id)}
                    onClick={() => toggleClub(club.id)}
                  >
                    {club.name}
                  </Chip>
                ))}
              </div>
            </Section>
          </div>

          <DialogFooter className="shrink-0">
            <Button type="button" variant="outline" onClick={() => apply({})}>
              Clean all
            </Button>
            <Button type="submit">Apply</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="text-muted-foreground mb-1.5 text-xs font-black uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-md border px-2.5 py-1 text-xs font-bold transition-colors",
        active
          ? "bg-brand text-brand-foreground border-transparent"
          : "border-border hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
