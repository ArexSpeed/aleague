import { SegmentedControl } from "@/components/toggle/segmented-control";
import type { RegioGroupOption } from "@/sports/speedway/api/regio";
import { buildTournamentHref, type TournamentParams } from "../search-params";

/** Group filter of Regio (All and 1-8). The URL keeps it across the Table, Fixtures and Stats tabs. */
export function RegioGroupFilter({
  params,
  options,
}: {
  params: TournamentParams;
  options: RegioGroupOption[];
}) {
  return (
    <div className="mb-2 min-w-0 py-0.5">
      <SegmentedControl
        label="Group"
        variant="brand"
        options={options.map((option) => ({
          key: option.value,
          label: option.label,
          ...(option.title ? { title: option.title } : {}),
          active: params.group === option.value,
          href: buildTournamentHref(params, { group: option.value as TournamentParams["group"] }),
        }))}
      />
    </div>
  );
}