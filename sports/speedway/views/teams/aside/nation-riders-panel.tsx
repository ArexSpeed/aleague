import { SegmentedControl } from "@/components/toggle/segmented-control";
import { getNationSquadView } from "@/sports/speedway/api/national-squad";
import { NATIONAL_SQUAD_SIZE } from "@/sports/speedway/sim/national-squad";
import { buildTeamsHref, SQUAD_KINDS, type TeamsParams } from "../teams-params";
import { SelectSquadDialog } from "./select-squad-dialog";

/** Riders of a nation: its squad (saved, or the automatic pick), an Open / Junior switch and Select squad. */
export async function NationRidersPanel({
  nation,
  params,
}: {
  nation: { code: string; name: string };
  params: TeamsParams;
}) {
  const kind = params.squad;
  const squad = await getNationSquadView(nation.code, kind);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          variant="neutral"
          label="Squad"
          options={SQUAD_KINDS.map((item) => ({
            key: item.id,
            href: buildTeamsHref(params, { squad: item.id }),
            active: kind === item.id,
            label: item.label,
          }))}
        />
        <SelectSquadDialog
          key={`${nation.code}-${kind}`}
          nationCode={nation.code}
          nationName={nation.name}
          kind={kind}
          squadSize={NATIONAL_SQUAD_SIZE}
          candidates={squad.candidates}
          currentIds={squad.riders.map((rider) => rider.id)}
          autoIds={squad.autoIds}
        />
      </div>

      <div className="flex items-center gap-2">
        <h3 className="text-[10px] font-black tracking-wider text-brand uppercase">
          Squad {squad.riders.length}/{NATIONAL_SQUAD_SIZE}
        </h3>
        {squad.auto ? (
          <span className="rounded-md bg-fg/5 px-1.5 py-0.5 text-[10px] font-black text-fg-muted uppercase">
            Auto
          </span>
        ) : null}
      </div>

      <ul className="space-y-1.5">
        {squad.riders.map((rider) => (
          <li
            key={rider.id}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
          >
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-sm font-black text-fg uppercase">{rider.name}</span>
              <span className="truncate text-[11px] font-semibold text-fg-faint">
                {rider.age} · {rider.role} · {rider.club}
              </span>
            </span>
            <span className="rounded-md bg-fg/5 px-2 py-1 text-[11px] font-black text-fg-muted">
              OVR {rider.overall.toFixed(1)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}