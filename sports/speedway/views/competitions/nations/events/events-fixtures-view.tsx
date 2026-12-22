import { matchHref } from "@/sports/speedway/api/match-links";
import Link from "next/link";
import { Flag } from "lucide-react";

import { Widget } from "@/components/data/widget";
import { getTeamEvent, teamEventTag } from "@/sports/speedway/api/team-event";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { EventSlot } from "./event-slot";

export async function EventsFixturesView({
  params,
  competition,
}: {
  params: LeagueParams;
  competition: "fours" | "pairs";
}) {
  const event = await getTeamEvent(teamEventTag(competition, params.category));

  return (
    <div className="mt-3 grid gap-3 xl:grid-cols-2">
      {event.matches.map((match) => (
        <Widget
          key={match.id}
          icon={Flag}
          title={match.label}
          hint={`${event.host ? `Host: ${event.host.name}` : "Host: TBD"} · ${
            match.status === "finished"
              ? "Finished"
              : match.status === "in-progress"
                ? `Heat ${match.heatsPlayed}/${match.heatsTotal}`
                : "Not started"
          }`}
        >
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {match.slots.map((slot) => {
              const result = match.rows?.find((row) => row.code === slot.code);
              return (
                <li
                  key={slot.key}
                  className="border-line flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2"
                >
                  <EventSlot
                    slot={slot}
                    href={
                      slot.code
                        ? buildLeagueHref(params, { team: slot.code, panel: "stats" })
                        : null
                    }
                  />
                  {result ? (
                    <span className="text-fg-muted shrink-0 text-xs font-black tabular-nums">
                      {result.position}. · {result.points} pts
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Link
            href={matchHref(match.id)}
            className="text-brand mt-3 inline-block text-xs font-bold hover:underline"
          >
            Open match
          </Link>
        </Widget>
      ))}
    </div>
  );
}
