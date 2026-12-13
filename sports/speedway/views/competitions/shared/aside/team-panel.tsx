import type { Venue } from "@/components/toggle/venue-toggle";
import { getClubPanelData } from "@/sports/speedway/api/club-panel";
import {
  CLUB_STATS_SOURCE_LABELS,
  CLUB_STATS_SOURCES,
  type ClubStatsSource,
} from "@/sports/speedway/competitions-config";
import { panelParts, type PanelTab } from "./panel-tabs";
import { TeamPanelView } from "./team-panel-view";
import { EventGames } from "./team/event-games";
import { EventStats } from "./team/event-stats";

const CLUB_SOURCE_OPTIONS = CLUB_STATS_SOURCES.map((id) => ({
  id,
  label: CLUB_STATS_SOURCE_LABELS[id],
}));

type TeamPanelProps = {
  clubId: string;
  /** Competition whose matches are counted in every tab. */
  source: ClubStatsSource;
  /** Tournaments page: regio, fours or pairs. */
  competition?: string;
  panel: PanelTab;
  venue: Venue;
  /** Link to the current page with another tab or source; the page keeps the rest of its params. */
  hrefFor: (patch: { panel?: PanelTab; source?: ClubStatsSource }) => string;
};

/** Club panel (?team=...) in the league, the cup and the tournaments. Nations use TeamPanelView directly. */
export async function TeamPanel({
  clubId,
  source,
  competition,
  panel,
  venue,
  hrefFor,
}: TeamPanelProps) {
  const data = await getClubPanelData(clubId, source, panelParts(panel), competition);
  if (!data) return null;

  return (
    <TeamPanelView
      data={data}
      sources={CLUB_SOURCE_OPTIONS}
      panel={panel}
      venue={venue}
      hrefFor={hrefFor}
      statsContent={data.event ? <EventStats stats={data.event.stats} /> : undefined}
      gamesContent={
        data.event ? (
          <EventGames title={`Games: ${data.team.name}`} games={data.event.games} />
        ) : undefined
      }
    />
  );
}