import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { requireSport, SPORT_IDS } from "@/sports/registry";
import { OwnerScope } from "@/components/auth/owner-scope";
import { isOwner } from "@/lib/auth/owner";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import { readSeasonStatus } from "@/sports/speedway/sim/season-store";
import { ensureSeason } from "@/sports/speedway/sim/ensure-season";
import { SeasonScope } from "@/sports/speedway/views/season-scope";

type SportLayoutProps = {
  children: ReactNode;
  params: Promise<{ sport: string }>;
};

export function generateStaticParams() {
  return SPORT_IDS.map((sport) => ({ sport }));
}

/**
 * Validates the sport segment once for the whole subtree and frames every page.
 * params are runtime data, so they are read inside Suspense; until then a plain
 * shell-coloured frame is shown (no layout jump, no blocked navigation).
 */
export default function SportLayout(props: SportLayoutProps) {
  return (
    <Suspense fallback={<div className="bg-shell-deep h-dvh" />}>
      <SportShell {...props} />
    </Suspense>
  );
}

async function SportShell({ children, params }: SportLayoutProps) {
  const { sport } = await params;
  const { config } = requireSport(sport);
  const owner = await isOwner();
  await ensureSeason();
  const active = sport !== "speedway" || (await readSeasonStatus(CURRENT_SEASON_ID)) === "active";

  return (
    <OwnerScope isOwner={owner && active}>
      <SeasonScope seasonId={CURRENT_SEASON_ID}>
        <AppShell sport={config.id} sportName={config.name}>
          {children}
        </AppShell>
      </SeasonScope>
    </OwnerScope>
  );
}
