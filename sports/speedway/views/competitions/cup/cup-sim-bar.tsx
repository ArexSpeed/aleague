import { simulateCupRoundAction, simulateSuperCupRoundAction } from "@/sports/speedway/sim/actions";
import { isSimEnabled } from "@/sports/speedway/sim/sim-config";
import { SimButton } from "@/sports/speedway/views/sim/sim-button";

/** Test tool above the Cup and SuperCup fixtures: simulate every known match of the next round. */
export function CupSimBar({
  roundId,
  label,
  competition = "cup",
}: {
  roundId: string;
  label: string;
  competition?: "cup" | "supercup";
}) {
  if (!isSimEnabled()) return null;
  const action = competition === "supercup" ? simulateSuperCupRoundAction : simulateCupRoundAction;
  return (
    <div className="flex flex-wrap items-center gap-2 py-1.5">
      <span className="text-fg-faint text-[10px] font-black tracking-wider uppercase">
        Test tools
      </span>
      <SimButton tone="primary" action={action.bind(null, roundId)}>
        Simulate {label}
      </SimButton>
    </div>
  );
}
