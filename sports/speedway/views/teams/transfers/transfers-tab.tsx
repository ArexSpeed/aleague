import { getClubTransfers, getTransferBoard } from "@/sports/speedway/api/transfers";
import { FREE_AGENTS_ID } from "@/sports/speedway/types/roster";
import type { TeamsParams } from "../teams-params";
import { TeamTransfers } from "./team-transfers";
import { TransferBoard } from "./transfer-board";
import { TransfersToolbar } from "./transfers-toolbar";

function LoadError({ failed }: { failed: boolean }) {
  return failed ? (
    <p role="alert" className="text-loss mt-3 text-sm font-semibold">
      Could not load transfers
    </p>
  ) : null;
}

/** Transfers tab: all squads of a season side by side, or the transfer list of one team. */
export async function TransfersTab({ params }: { params: TeamsParams }) {
  const team = params.transferTeam;

  if (team) {
    const { seasons, failed } = await getClubTransfers(team === FREE_AGENTS_ID ? "" : team);
    return (
      <div className="pb-3">
        <TransfersToolbar params={params} />
        <LoadError failed={failed} />
        <TeamTransfers seasons={seasons} />
      </div>
    );
  }

  const { tiles, failed } = await getTransferBoard(params.season);
  return (
    <div className="pb-3">
      <TransfersToolbar params={params} />
      <LoadError failed={failed} />
      <TransferBoard tiles={tiles} />
    </div>
  );
}
