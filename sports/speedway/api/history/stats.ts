import { loadCompetitionsHistory } from "@/sports/speedway/api/competition-history";
import { loadRiderSeasonFile } from "@/sports/speedway/api/rider-profile";
import type { HistorySeasonId } from "@/sports/speedway/data/history/seasons";
import type { LeagueRiderWithSkills, RiderTelemetry } from "@/sports/speedway/types/league";
import type {
  RiderCompetitionId,
  RiderIndividualLine,
  RiderTeamLine,
} from "@/sports/speedway/types/rider-profile";
import { getPastRiders, type PastClub } from "./riders";

/** Riders' numbers of one competition of a finished season, joined with who they were then. */

export type HistoryIndividualStats = {
  id: string;
  firstName: string;
  lastName: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  teamIcon: string;
  line: RiderIndividualLine;
};

export type HistoryStats = {
  /** Competitions with teams; empty for an individual one. */
  riders: LeagueRiderWithSkills[];
  /** Individual competitions, from the 1st place. */
  individual: HistoryIndividualStats[];
};

const telemetry = (line?: RiderTeamLine): RiderTelemetry => ({
  matches: line?.matches ?? 0,
  heats: line?.heats ?? 0,
  avgMatch: line?.avgMatch ?? 0,
  avgHeat: line?.avgHeat ?? 0,
  bonus: line?.bonus ?? 0,
  points: line?.points ?? 0,
  firsts: line?.places[0] ?? 0,
  seconds: line?.places[1] ?? 0,
  thirds: line?.places[2] ?? 0,
  fourths: line?.places[3] ?? 0,
  w: 0,
  d: 0,
  t: 0,
});

export async function getHistoryStats(
  season: HistorySeasonId,
  competition: RiderCompetitionId,
  nation?: string,
): Promise<HistoryStats> {
  const [file, competitions, riders] = await Promise.all([
    loadRiderSeasonFile(season),
    loadCompetitionsHistory(season),
    getPastRiders(season),
  ]);
  const result: HistoryStats = { riders: [], individual: [] };
  if (!file || !competitions) return result;
  const byNation = competition.startsWith("nation-");

  for (const rider of riders) {
    const line = file.riders[rider.id]?.stats.find((item) => item.competition === competition);
    if (!line || (nation && rider.nation !== nation)) continue;

    // In the nation competitions the team of a rider is his nation, not his club.
    const country = byNation && rider.nation ? competitions.nations[rider.nation] : undefined;
    const team: PastClub = country
      ? {
          id: rider.nation!,
          name: country.name,
          subName: "",
          color: country.color,
          icon: rider.nation!,
        }
      : rider.team;

    const who = {
      id: rider.id,
      firstName: rider.firstName,
      lastName: rider.lastName,
      teamId: team.id,
      teamName: team.name,
      teamColor: team.color,
      teamIcon: team.icon,
    };

    if (line.kind === "individual") {
      result.individual.push({ ...who, line });
      continue;
    }
    result.riders.push({
      ...who,
      ...telemetry(line),
      pos: 0,
      name: `${rider.firstName} ${rider.lastName}`,
      role: "",
      teamSubName: team.subName,
      // Home and away are not saved in History, the page hides that filter.
      home: telemetry(),
      away: telemetry(),
      age: rider.age,
      skills: {
        strength: rider.strength,
        technique: rider.technique,
        fighting: rider.fighting,
        reflex: rider.reflex,
        condition: rider.condition,
      },
    });
  }

  result.individual.sort((a, b) => a.line.place - b.line.place);
  return result;
}
