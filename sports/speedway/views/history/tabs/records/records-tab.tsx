import { TeamLogo } from "@/components/data/team-logo";
import { getRecordData } from "@/sports/speedway/api/history/records";
import { buildRecords } from "@/sports/speedway/sim/history/records";
import { EmptyHistory } from "../../empty-history";
import { PastMatchLink } from "../../match-link";
import type { HistoryParams } from "../../search-params";
import { archiveIds, riderCompetition } from "../../selected-competition";

/** Records of one competition over all finished seasons, the top 3 of each. */
export async function RecordsTab({ params }: { params: HistoryParams }) {
  const { id, nation } = riderCompetition(params);
  const { data, teams, riders } = await getRecordData(archiveIds(params), id, nation);
  const records = buildRecords(data, params.kind === "individual" ? "individual" : "team");

  if (records.length === 0) {
    return <EmptyHistory>No records of this competition yet</EmptyHistory>;
  }

  return (
    <div className="flex min-w-0 flex-col gap-2 px-1 py-2">
      {records.map((record) => (
        <section key={record.id} className="bg-surface rounded-lg px-2 py-1.5 shadow-xs">
          <h2 className="text-fg-muted mb-1 text-xs font-black uppercase">{record.label}</h2>
          <ol className="flex flex-col gap-1">
            {record.entries.map((entry, index) => {
              const holder = (entry.holder === "team" ? teams : riders).get(entry.holderId);
              return (
                <li key={index} className="flex items-center gap-2">
                  <TeamLogo
                    color={holder?.color ?? "transparent"}
                    icon={holder?.icon ?? ""}
                    className="size-6 text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-fg truncate text-xs font-extrabold uppercase">
                      {holder?.name ?? entry.holderId}
                    </p>
                    <p className="text-fg-muted text-[11px] font-semibold">
                      {entry.season ? `Season ${entry.season}` : "All seasons"}
                      {entry.note ? ` · ${entry.note}` : null}
                      {entry.match ? (
                        <>
                          {" · "}
                          <PastMatchLink match={entry.match} teams={teams} />
                        </>
                      ) : null}
                    </p>
                  </div>
                  <span className="bg-brand text-brand-foreground flex h-7 min-w-12 shrink-0 items-center justify-center rounded-lg px-1.5 text-xs font-extrabold">
                    {entry.text}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
