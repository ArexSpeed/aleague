import { Trophy } from "lucide-react";

import { Widget } from "@/components/data/widget";
import { getTeamEvent, teamEventTag, type TeamEventMatchView } from "@/sports/speedway/api/team-event";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { EventSlot } from "./event-slot";

const COLUMNS = ["Heats", "1st", "2nd", "3rd", "Pts"] as const;

/** Pairs: one classification of the whole field. Zeros until the match is played. */
function PairsTable({ match, params }: { match: TeamEventMatchView; params: LeagueParams }) {
  return (
    <Widget icon={Trophy} title="Classification" hint="After the tournament">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-[11px] font-black tracking-wider text-fg-faint uppercase">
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
            {match.slots.map((slot, index) => (
              <tr key={slot.key} className="border-t border-line">
                <td className="py-2 font-black text-fg-muted">{index + 1}</td>
                <td className="py-2">
                  <EventSlot
                    slot={slot}
                    href={slot.code ? buildLeagueHref(params, { team: slot.code, panel: "stats" }) : null}
                  />
                </td>
                {COLUMNS.map((column) => (
                  <td key={column} className="py-2 text-right font-bold text-fg-muted tabular-nums">
                    0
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
      hint={advancing ? `Top ${advancing} advance` : "Winner takes the title"}
    >
      <ol className="grid gap-1.5">
        {match.slots.map((slot, index) => (
          <li
            key={slot.key}
            className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="w-4 text-sm font-black text-fg-muted">{index + 1}</span>
              <EventSlot
                slot={slot}
                href={slot.code ? buildLeagueHref(params, { team: slot.code, panel: "stats" }) : null}
              />
            </span>
            <span className="flex items-center gap-3 text-sm font-bold text-fg-muted tabular-nums">
              {advancing && index < advancing ? (
                <span className="text-[10px] font-black tracking-wider text-positive uppercase">
                  Final
                </span>
              ) : null}
              0
            </span>
          </li>
        ))}
      </ol>
    </Widget>
  );
}

/**
 * Table of Nation Fours and Pairs. Nobody has ridden yet, so every number is zero and the order is the
 * seeding; results arrive with the simulation.
 */
export function EventsTableView({
  params,
  competition,
}: {
  params: LeagueParams;
  competition: "fours" | "pairs";
}) {
  const event = getTeamEvent(teamEventTag(competition, params.category));

  if (competition === "pairs") {
    const [match] = event.matches;
    return (
      <div className="mt-3 grid gap-3">{match ? <PairsTable match={match} params={params} /> : null}</div>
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
    </div>
  );
}