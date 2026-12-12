import { Medal, Trophy } from "lucide-react";

import { Widget } from "@/components/data/widget";
import {
  getTeamEvent,
  teamEventTag,
  type TeamEventMatchView,
  type TeamEventSlotView,
} from "@/sports/speedway/api/team-event";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { EventSlot } from "./event-slot";

const COLUMNS = ["Heats", "1st", "2nd", "3rd", "Pts"] as const;

/** Rows of a match: the result when heats have been ridden, otherwise the nations in seeding order with zeros. */
function rowsOf(match: TeamEventMatchView) {
  if (match.rows) {
    return match.rows.map((row) => ({
      key: row.code,
      position: row.position,
      slot: {
        key: `${match.id}-${row.code}`,
        code: row.code,
        name: row.name,
        color: row.color,
        caption: null,
      } satisfies TeamEventSlotView,
      rides: row.rides,
      places: row.places,
      points: row.points,
    }));
  }
  return match.slots.map((slot, index) => ({
    key: slot.key,
    position: index + 1,
    slot,
    rides: 0,
    places: [0, 0, 0] as [number, number, number],
    points: 0,
  }));
}

const statusText = (match: TeamEventMatchView) =>
  match.status === "finished"
    ? "Final"
    : match.status === "in-progress"
      ? `Provisional · ${match.heatsPlayed}/${match.heatsTotal}`
      : "Not ridden yet";

/** Pairs: one classification of the whole field. */
function PairsTable({ match, params }: { match: TeamEventMatchView; params: LeagueParams }) {
  return (
    <Widget icon={Trophy} title="Classification" hint={statusText(match)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-fg-faint text-left text-[11px] font-black tracking-wider uppercase">
              <th className="w-8 py-1.5">Pos</th>
              <th className="py-1.5">Nation</th>
              {COLUMNS.map((column) => (
                <th key={column} className="w-12 py-1.5 text-right">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsOf(match).map((row) => (
              <tr key={row.key} className="border-line border-t">
                <td className="text-fg-muted py-2 font-black">{row.position}</td>
                <td className="py-2">
                  <EventSlot
                    slot={row.slot}
                    href={
                      row.slot.code
                        ? buildLeagueHref(params, { team: row.slot.code, panel: "stats" })
                        : null
                    }
                  />
                </td>
                {[row.rides, ...row.places, row.points].map((value, i) => (
                  <td key={i} className="text-fg-muted py-2 text-right font-bold tabular-nums">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Widget>
  );
}

/** Fours: a list of four per match, the first two of a semifinal advance. */
function FoursSection({
  match,
  params,
  advancing,
}: {
  match: TeamEventMatchView;
  params: LeagueParams;
  advancing: number | null;
}) {
  return (
    <Widget
      icon={Trophy}
      title={match.label}
      hint={`${statusText(match)}${advancing ? ` · Top ${advancing} advance` : ""}`}
    >
      <ol className="grid gap-1.5">
        {rowsOf(match).map((row) => (
          <li
            key={row.key}
            className="border-line flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="text-fg-muted w-4 text-sm font-black">{row.position}</span>
              <EventSlot
                slot={row.slot}
                href={
                  row.slot.code
                    ? buildLeagueHref(params, { team: row.slot.code, panel: "stats" })
                    : null
                }
              />
            </span>
            <span className="text-fg-muted flex items-center gap-3 text-sm font-bold tabular-nums">
              {advancing && match.rows && row.position <= advancing ? (
                <span className="text-positive text-[10px] font-black tracking-wider uppercase">
                  Final
                </span>
              ) : null}
              {row.points}
            </span>
          </li>
        ))}
      </ol>
    </Widget>
  );
}

/** Final places 1-8 of Nation Fours: the final decides 1-4, the semifinals 5-8. */
function FoursPlaces({
  places,
  params,
  seededByLeague,
}: {
  places: Awaited<ReturnType<typeof getTeamEvent>>["places"];
  params: LeagueParams;
  seededByLeague: boolean;
}) {
  return (
    <Widget
      icon={Medal}
      title="Final places"
      hint={seededByLeague ? "Seeded by the league table" : "Seeded by the draw order"}
    >
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {places.map((item) => (
          <li
            key={item.place}
            className="border-line flex items-center gap-3 rounded-xl border px-3 py-2"
          >
            <span className="text-fg-muted w-4 text-sm font-black">{item.place}</span>
            <EventSlot
              slot={{
                key: `place-${item.place}`,
                code: item.code,
                name: item.name,
                color: item.color,
                caption: null,
              }}
              href={item.code ? buildLeagueHref(params, { team: item.code, panel: "stats" }) : null}
            />
          </li>
        ))}
      </ol>
    </Widget>
  );
}

/**
 * Table of Nation Fours and Pairs. Before the first heat every number is zero and the order is the seeding;
 * then it follows the results of the matches (a provisional table until the match is finished).
 */
export async function EventsTableView({
  params,
  competition,
}: {
  params: LeagueParams;
  competition: "fours" | "pairs";
}) {
  const event = await getTeamEvent(teamEventTag(competition, params.category));

  if (competition === "pairs") {
    const [match] = event.matches;
    return (
      <div className="mt-3 grid gap-3">
        {match ? <PairsTable match={match} params={params} /> : null}
      </div>
    );
  }

  return (
    <div className="mt-3 grid gap-3 xl:grid-cols-2">
      {event.matches.map((match) => (
        <FoursSection
          key={match.id}
          match={match}
          params={params}
          advancing={match.stage === "final" ? null : 2}
        />
      ))}
      <div className="xl:col-span-2">
        <FoursPlaces places={event.places} params={params} seededByLeague={event.seededByLeague} />
      </div>
    </div>
  );
}
