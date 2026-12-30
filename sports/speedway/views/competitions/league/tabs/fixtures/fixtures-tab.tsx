import { connection } from "next/server";
import { FixtureList } from "@/components/fixtures/fixture-list";
import { todayIso } from "@/lib/format";
import { getFinalStageNotice, getFixtures, getSchedule } from "@/sports/speedway/api/fixtures";
import { getNationJuniorFixtures, getNationLeagueFixtures } from "@/sports/speedway/api/nations";
import type { FixtureWithTeams } from "@/sports/speedway/types/fixtures";
import type { ScheduleEntry } from "@/sports/speedway/types/schedule";
import { AutoRefresh } from "@/sports/speedway/views/live/auto-refresh";
import { isPlayed, toGroups, type ScheduleControls } from "../../fixture-cards";
import type { LeagueParams } from "../../search-params";
import { FixturesToolbar } from "./fixtures-toolbar";
import { RoundSimBar } from "./round-sim-bar";
import { canEditSeason } from "@/sports/speedway/sim/sim-access";
import { KickoffDialog, LeagueStartDialog } from "./schedule-dialogs";

/** A match of the list is being ridden or about to start. */
function isRunning(fixtures: FixtureWithTeams[], schedule: Map<string, ScheduleEntry>): boolean {
  const soon = Date.now() + 2 * 60_000;
  return fixtures.some((f) => {
    const entry = schedule.get(f.id);
    return (
      !isPlayed(f) &&
      entry?.mode === "auto" &&
      entry.startsAt !== null &&
      Date.parse(entry.startsAt) <= soon
    );
  });
}

export type FixtureFilter = "all" | "upcoming" | "recent";

function applyFilter(fixtures: FixtureWithTeams[], filter: FixtureFilter): FixtureWithTeams[] {
  const sorted = [...fixtures].sort((a, b) =>
    `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
  );
  if (filter === "upcoming") return sorted.filter((f) => !isPlayed(f));
  if (filter === "recent") return sorted.filter(isPlayed).reverse(); // newest first
  return sorted;
}

/** Fixtures tab: toolbar, then rounds with match cards. `filter` comes from your All / Upcoming / Recent toggle. */
export async function FixturesTab({ params }: { params: LeagueParams }) {
  const isNationCompetition =
    params.kind === "nation" && ["league", "junior"].includes(params.competition ?? "");
  const fixtures =
    params.kind === "nation" && params.competition === "league"
      ? await getNationLeagueFixtures()
      : params.kind === "nation" && params.competition === "junior"
        ? await getNationJuniorFixtures()
        : await getFixtures(params.group);
  const notice = params.kind === "league" ? await getFinalStageNotice(params.group) : null;
  await connection();
  const today = todayIso();
  const canSchedule = params.kind === "league" && (await canEditSeason());
  // Guests need the schedule too: the list refreshes itself while matches are running.
  const allSchedule = params.kind === "league" ? await getSchedule() : new Map();
  const schedule = canSchedule ? allSchedule : null;
  const modeOf = (id: string) => (schedule?.get(id)?.mode === "auto" ? "Auto" : "Simulate");
  const controls: ScheduleControls | undefined = schedule
    ? {
        round: (matchday, items) => {
          const open = items.filter((f) => !isPlayed(f));
          const modes = new Set(open.map((f) => modeOf(f.id)));
          return (
            <KickoffDialog
              target={{ group: params.group, matchday }}
              title={`Round ${matchday}`}
              trigger={`Schedule round · ${modes.size === 1 ? [...modes][0] : "Mixed"}`}
              date={open[0]!.date}
              time={open[0]!.time}
            />
          );
        },
        match: (f) => (
          <KickoffDialog
            target={{ fixtureId: f.id }}
            title={`${f.home.name} - ${f.away.name}`}
            trigger={modeOf(f.id)}
            date={f.date}
            time={f.time}
          />
        ),
      }
    : undefined;
  const groups = toGroups(applyFilter(fixtures, params.schedule), params, today, controls);

  // First round that still has a match to play (for the test tool "Simulate round").
  const open = fixtures.filter((f) => !isPlayed(f)).map((f) => f.matchday);
  const nextRound = open.length > 0 ? Math.min(...open) : null;

  return (
    <div className="mt-1 min-w-0">
      {/* Here stays your toolbar with the All / Upcoming / Recent toggle. */}
      <FixturesToolbar params={params} />
      {params.kind !== "nation" || isNationCompetition ? (
        <RoundSimBar
          group={params.group}
          matchday={nextRound}
          nationCompetition={
            isNationCompetition
              ? params.competition === "junior"
                ? "nation-junior"
                : "nation-league"
              : undefined
          }
        />
      ) : null}
      {canSchedule ? (
        <div className="py-1.5">
          <LeagueStartDialog />
        </div>
      ) : null}
      {isRunning(fixtures, allSchedule) ? <AutoRefresh seconds={30} /> : null}
      <FixtureList groups={groups} empty="Brak meczów" />
      {notice ? <p className="text-fg-faint py-1 text-xs font-semibold">{notice}</p> : null}
    </div>
  );
}
