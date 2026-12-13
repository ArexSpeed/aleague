import { simulateRegioRoundAction } from "@/sports/speedway/sim/regio/actions";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tools above the Regio fixtures: simulate the shown round, in the selected group or in all groups. */
export function RegioSimBar({
  round,
  label,
  group,
}: {
  round: string;
  label: string;
  group: string;
}) {
  if (!isSimEnabled()) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-[10px] font-black tracking-wider text-fg-faint uppercase">
        Test tools
      </span>
      <SimButton tone="primary" action={simulateRegioRoundAction.bind(null, round, group)}>
        Simulate {label.toLowerCase()}
      </SimButton>
    </div>
  );
}