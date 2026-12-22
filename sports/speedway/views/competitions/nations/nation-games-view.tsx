import { matchHref } from "@/sports/speedway/api/match-links";
import { FixtureCard } from "@/components/fixtures/fixture-card";
import { getNationGames } from "@/sports/speedway/api/nations";
import { todayIso } from "@/lib/format";
import { getFixtureStatus } from "@/components/fixtures/fixture-status";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { RoundSimBar } from "@/sports/speedway/views/competitions/league/tabs/fixtures/round-sim-bar";
import type { FixtureWithTeams } from "@/sports/speedway/types/fixtures";
import { NationGroupTable } from "./nation-group-table";

const SIM_LABELS: Record<number, string> = { 4: "semi-finals", 5: "3rd place and final" };

function card(fixture: FixtureWithTeams, today: string, params: LeagueParams) {
  const score =
    fixture.homeScore !== null && fixture.awayScore !== null
      ? { home: fixture.homeScore, away: fixture.awayScore }
      : null;
  const team = (ref: FixtureWithTeams["home"]) => ({
    name: ref.name,
    subName: ref.subName,
    color: ref.color,
    icon: ref.badgeIcon,
    // No id = the side is not known yet.
    href: ref.id ? buildLeagueHref(params, { team: ref.id, panel: "stats" }) : null,
  });
  return {
    id: fixture.id,
    home: team(fixture.home),
    away: team(fixture.away),
    score,
    status: getFixtureStatus(
      {
        date: fixture.date,
        time: fixture.time,
        played: score !== null,
        draw: score !== null && score.home === score.away,
      },
      today,
    ),
    matchHref: fixture.homeId && fixture.awayId ? matchHref(fixture.id) : null,
  };
}

/** First matchday of the list with a match that can be played now, null when there is none. */
function openMatchday(fixtures: FixtureWithTeams[]): number | null {
  const open = fixtures.filter((f) => f.homeScore === null && f.homeId && f.awayId);
  return open.length > 0 ? Math.min(...open.map((f) => f.matchday)) : null;
}

export async function NationGamesView({
  activeTab,
  params,
}: {
  activeTab: string;
  params: LeagueParams;
}) {
  const data = await getNationGames();
  const today = todayIso();
  const fixtures = activeTab === "final" ? data.final : [...data.groups.A, ...data.groups.B];
  const matchday = openMatchday(fixtures);
  const simBar = (
    <RoundSimBar
      group=""
      nationCompetition="nation-games"
      matchday={matchday}
      label={matchday === null ? undefined : SIM_LABELS[matchday]}
    />
  );

  if (activeTab === "final") {
    return (
      <div className="mt-1 min-w-0">
        {simBar}
        <ul className="grid gap-2">
          {data.final.map((fixture) => (
            <FixtureCard key={fixture.id} fixture={card(fixture, today, params)} />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="mt-1 min-w-0">
      {simBar}
      <div className="grid gap-4 2xl:grid-cols-2">
        {(["A", "B"] as const).map((group) => (
          <section key={group} className="min-w-0">
            <h2 className="text-fg mb-2 text-sm font-black">Group {group}</h2>
            <NationGroupTable
              rows={data.tables[group]}
              hrefFor={(team) => buildLeagueHref(params, { team, panel: "stats" })}
            />
            <ul className="grid gap-2">
              {data.groups[group].map((fixture) => (
                <FixtureCard key={fixture.id} fixture={card(fixture, today, params)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
