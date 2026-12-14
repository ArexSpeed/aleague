import { ColorDot, PositionBadge, RowName } from "@/components/table/row-lead";
import { TableRow } from "@/components/table/table-row";
import { teamPath } from "@/lib/paths";
import type {
  SuperCupFieldRow,
  SuperCupFieldView as FieldData,
} from "@/sports/speedway/api/supercup";

function Row({ row }: { row: SuperCupFieldRow }) {
  return (
    <TableRow
      item={row}
      columns={[]}
      href={row.clubId ? teamPath("speedway", row.clubId) : undefined}
      density="detailed"
      detail={row.club ? row.reasons.join(", ") : undefined}
      lead={
        <>
          <PositionBadge value={row.number} className="bg-chip text-chip-foreground font-bold" />
          <ColorDot color={row.club?.color ?? "transparent"} />
          {row.club ? (
            <RowName primary={row.club.name.split(" ")[0]!} secondary={row.club.subName} />
          ) : (
            <RowName primary="TBD" secondary={row.reasons.join(", ")} />
          )}
        </>
      }
    />
  );
}

/** SuperCup > Field: the 16 places with the reasons of every club. */
export function SuperCupFieldView({ view }: { view: FieldData }) {
  return (
    <div className="mt-1 min-w-0">
      {view.complete ? null : (
        <p className="border-line bg-control text-fg-muted mb-1 rounded-xl border px-3 py-2 text-xs font-semibold">
          Waiting for: {view.missing.join(", ") || "more qualified clubs"}
        </p>
      )}
      <ol className="px-1 pb-1">
        {view.rows.map((row) => (
          <Row key={row.id} row={row} />
        ))}
      </ol>
    </div>
  );
}
