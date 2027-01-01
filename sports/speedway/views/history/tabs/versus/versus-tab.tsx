import { TeamLogo } from "@/components/data/team-logo";
import { StatTile } from "@/components/data/stat-tile";
import { LinkSelect } from "@/components/toggle/link-select";
import { SegmentedControl } from "@/components/toggle/segmented-control";
import { getVersus } from "@/sports/speedway/api/history/versus";
import { stageLabel } from "@/sports/speedway/sim/history/stage-label";
import { EmptyHistory } from "../../empty-history";
import { PastMatchLink } from "../../match-link";
import { historyHref, type HistoryParams } from "../../search-params";
import { competitionName } from "./competition-name";

/** Head-to-head of two clubs or two nations over all finished seasons. */
export async function VersusTab({ params }: { params: HistoryParams }) {
  const { sport, teams: kind, a, b } = params;
  const href = (patch: Partial<HistoryParams>) => historyHref(sport, { ...params, ...patch });
  const { options, teams, result } = await getVersus(kind, a, b);

  // Anything else in the URL (unknown id, the same team twice) shows as not picked.
  const pickedA = teams.has(a) ? a : "";
  const pickedB = teams.has(b) && b !== a ? b : "";

  const picker = (side: "a" | "b", value: string, label: string) => (
    <LinkSelect
      label={label}
      value={value}
      options={[
        { value: "", label, href: href({ [side]: "" }) },
        ...options
          // The same team cannot be on both sides.
          .filter((team) => team.id !== (side === "a" ? b : a))
          .map((team) => ({ value: team.id, label: team.name, href: href({ [side]: team.id }) })),
      ]}
    />
  );

  const logo = (id: string) => {
    const team = teams.get(id)!;
    // A nation has its code for a logo, it needs smaller letters than a club's emoji.
    const size = kind === "nations" ? "text-[10px] font-bold" : "text-base";
    return <TeamLogo color={team.color} icon={team.icon} className={`size-9 ${size}`} />;
  };

  return (
    <div className="flex min-w-0 flex-col gap-2 px-1 py-2">
      <SegmentedControl
        label="Teams"
        variant="brand"
        options={(["clubs", "nations"] as const).map((item) => ({
          key: item,
          label: item === "clubs" ? "Clubs" : "Nations",
          active: kind === item,
          href: href({ teams: item, a: "", b: "" }),
        }))}
      />
      <div className="flex flex-wrap items-center justify-center gap-2">
        {picker("a", pickedA, "Team A")}
        <span className="text-fg-faint text-xs font-black uppercase">vs</span>
        {picker("b", pickedB, "Team B")}
      </div>

      {!result ? (
        <EmptyHistory>Pick two {kind} to compare them</EmptyHistory>
      ) : (
        <>
          <section className="bg-surface flex items-center gap-2 rounded-lg px-2 py-2 shadow-xs">
            {logo(a)}
            <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
              <StatTile label="Wins" value={result.record.winsA} />
              <StatTile label="Draws" value={result.record.draws} />
              <StatTile label="Wins" value={result.record.winsB} />
            </div>
            {logo(b)}
          </section>

          <section className="bg-surface rounded-lg px-2 py-1.5 shadow-xs">
            <h2 className="text-fg-muted mb-1 text-xs font-black uppercase">
              Matches ({result.record.matches.length}) · points {result.record.pointsA}:
              {result.record.pointsB}
            </h2>
            {result.record.matches.length === 0 ? (
              <p className="text-fg-faint text-xs font-semibold">No direct matches</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {result.record.matches.map((match) => (
                  <li key={`${match.season}/${match.id}`} className="text-fg text-xs font-bold">
                    <span className="text-fg-faint mr-2">
                      S{match.season} · {competitionName(match.competitionId)}
                    </span>
                    <PastMatchLink match={match} teams={teams} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {result.meetings.length > 0 ? (
            <section className="bg-surface rounded-lg px-2 py-1.5 shadow-xs">
              <h2 className="text-fg-muted mb-1 text-xs font-black uppercase">
                Together in tournaments ({result.meetings.length})
              </h2>
              <ul className="flex flex-col gap-1">
                {result.meetings.map((meeting) => (
                  <li
                    key={`${meeting.season}/${meeting.competitionId}/${meeting.stageId}`}
                    className="text-fg text-xs font-bold"
                  >
                    <span className="text-fg-faint mr-2">
                      S{meeting.season} · {competitionName(meeting.competitionId)} ·{" "}
                      {stageLabel(meeting.stageId)}
                    </span>
                    {teams.get(a)!.name}: place {meeting.a.position} ({meeting.a.points} pts) ·{" "}
                    {teams.get(b)!.name}: place {meeting.b.position} ({meeting.b.points} pts)
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
