import { simulateRegioRoundAction } from "@/sports/speedway/sim/regio/actions";
import { canSimulate } from "@/sports/speedway/sim/sim-access";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tools above the Regio fixtures: simulate the shown round, in the selected group or in all groups. */
export async function RegioSimBar({
  round,
  label,
  group,
}: {
  round: string;
  label: string;
  group: string;
}) {
  if (!(await canSimulate())) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-fg-faint text-[10px] font-black tracking-wider uppercase">
        Test tools
      </span>
      <SimButton tone="primary" action={simulateRegioRoundAction.bind(null, round, group)}>
        Simulate {label.toLowerCase()}
      </SimButton>
    </div>
  );
}
