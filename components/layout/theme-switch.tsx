"use client";

import { Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { DEFAULT_THEME, THEMES, type ThemeId } from "@/lib/themes";

const subscribe = () => () => {};
/** false on the server and during hydration, true afterwards. */
const useMounted = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

const ICONS: Partial<Record<ThemeId, LucideIcon>> = { light: Sun, dark: Moon };

/** One button per theme in THEMES. Works for any number of themes. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  // Until mounted, behave exactly like the server did (default theme), so HTML matches.
  const current = mounted ? (theme ?? DEFAULT_THEME) : DEFAULT_THEME;

  return (
    <div role="group" aria-label="Theme" className="flex gap-1 rounded-lg bg-muted p-1">
      {THEMES.map((t) => {
        const Icon = ICONS[t.id];
        const active = t.id === current;
        return (
          <Button
            key={t.id}
            type="button"
            size="sm"
            variant={active ? "default" : "ghost"}
            aria-pressed={active}
            onClick={() => setTheme(t.id)}
            className="flex-1"
          >
            {Icon && <Icon data-icon="inline-start" aria-hidden />}
            {t.label}
          </Button>
        );
      })}
    </div>
  );
}