import type { SportModule } from "../types";
import { speedwayConfig } from "./config";
import { LeaguePage } from "./views/competitions/league/league-page";
import { CupPage } from "./views/competitions/cup/cup-page";
import { TournamentsPage } from "./views/competitions/tournaments/tournaments-page";
import { IndividualPage } from "./views/competitions/individual/individual-page";
import { HistoryPage } from "./views/history/history-page";
import { HomeView } from "./views/home/home-view";
import { SummaryView } from "./views/summary/summary-view";
import { TeamsView } from "./views/teams/teams-view";
import { MatchPage } from "./views/matches/match/match-page";
import { withLiveRiders } from "./views/with-live-riders";

/** Public surface of the speedway module (used only by sports/registry.ts). */
export const speedway: SportModule = {
  config: speedwayConfig,
  HomeView: withLiveRiders(HomeView),
  SummaryView: withLiveRiders(SummaryView),
  TeamsView: withLiveRiders(TeamsView),
  HistoryView: withLiveRiders(HistoryPage),
  MatchView: withLiveRiders(MatchPage),
  competitionViews: {
    league: withLiveRiders(LeaguePage),
    tournaments: withLiveRiders(TournamentsPage),
    cup: withLiveRiders(CupPage),
    individual: withLiveRiders(IndividualPage),
  },
};
