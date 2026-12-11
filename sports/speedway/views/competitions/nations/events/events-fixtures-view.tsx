import Link from "next/link"
import { Flag } from "lucide-react";
import { matchPath } from "@/lib/paths"
import { Widget } from "@/components/data/widget";
import { getTeamEvent, teamEventTag } from "@/sports/speedway/api/team-event";
import {
  buildLeagueHref,
  type LeagueParams,
} from "@/sports/speedway/views/competitions/league/search-params";
import { EventSlot } from "./event-slot";

/**
 * Fixtures of Nation Fours and Pairs: a card per match with its nations. A nation opens in the aside,
 * the card itself opens the match page.
 */
export function EventsFixturesView({
  params,
  competition,
}: {
  params: LeagueParams;
  competition: "fours" | "pairs";
}) {
  const event = getTeamEvent(teamEventTag(competition, params.category));

  return (
    <div className="mt-3 grid gap-3 xl:grid-cols-2">
      {event.matches.map((match) => (
        <Widget
          key={match.id}
          icon={Flag}
          title={match.label}
          hint={event.host ? `Host: ${event.host.name}` : "Host: TBD"}
        >
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {match.slots.map((slot) => (
              <li key={slot.key} className="min-w-0 rounded-xl border border-line px-3 py-2">
                <EventSlot
                  slot={slot}
                  href={slot.code ? buildLeagueHref(params, { team: slot.code, panel: "stats" }) : null}
                />
              </li>
            ))}
          </ul>
                    <Link
            href={matchPath(params.sport, match.id)}
            className="mt-3 inline-block text-xs font-bold text-brand hover:underline"
          >
            Open match
          </Link>
        </Widget>
      ))}
    </div>
  );
}