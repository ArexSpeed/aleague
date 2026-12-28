import { Suspense } from "react";

import { requireSport } from "@/sports/registry";

type Props = { params: Promise<{ sport: string }> };

export default function SeasonSummaryPage(props: Props) {
  return (
    <Suspense fallback={<div className="p-4 text-sm font-semibold opacity-60">Loading…</div>}>
      <SeasonSummaryContent {...props} />
    </Suspense>
  );
}

async function SeasonSummaryContent({ params }: Props) {
  const { sport } = await params;
  const { config, SummaryView } = requireSport(sport);

  return <SummaryView sport={config.id} />;
}
