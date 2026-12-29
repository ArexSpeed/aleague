import { HomeTabs } from "@/components/layout/home-tabs";
import { PagePlaceholder } from "@/components/layout/page-placeholder";
import type { SportViewProps } from "@/sports/types";

export function HomeView({ sport }: SportViewProps) {
  return (
    <div className="flex h-full min-h-0 flex-col p-3 md:p-4">
      <HomeTabs sport={sport} active="overview" />
      <div className="min-h-0 flex-1">
        <PagePlaceholder title="Home" hint="Speedway dashboard: widgety w kolejnym kroku" />
      </div>
    </div>
  );
}
