import { getHistorySeasons } from "@/sports/speedway/api/history-store";
import { loadRiderSeasonFile } from "@/sports/speedway/api/rider-profile";
import type { RecordData } from "@/sports/speedway/sim/history/records";
import type { RiderCompetitionId } from "@/sports/speedway/types/rider-profile";
import { getHistoryMatches } from "./matches";
import { getHistoryPlaces, type Holder } from "./places";
import { getPastRiders } from "./riders";

/** Everything the records of one competition are counted from, with the names of the holders. */

type RiderLines = Pick<RecordData, "riderGames" | "teamLines" | "individualLines">;

async function riderLines(competition: RiderCompetitionId, nation: string | undefined) {
  const lines: RiderLines = { riderGames: [], teamLines: [], individualLines: [] };
  const riders = new Map<string, Holder>();

  for (const season of await getHistorySeasons()) {
    const [file, past] = await Promise.all([loadRiderSeasonFile(season), getPastRiders(season)]);
    if (!file) continue;

    for (const rider of past) {
      const numbers = file.riders[rider.id];
      if (!numbers || (nation && rider.nation !== nation)) continue;
      const riderId = rider.id;
      const name = `${rider.firstName} ${rider.lastName}`;
      riders.set(riderId, { id: riderId, name, color: rider.team.color, icon: rider.team.icon });

      for (const line of numbers.stats) {
        if (line.competition !== competition) continue;
        if (line.kind === "team") {
          const { heats, points, avgHeat } = line;
          lines.teamLines.push({ season, riderId, heats, points, avgHeat });
        } else {
          const { points, wins, podiums } = line;
          lines.individualLines.push({ season, riderId, points, wins, podiums });
        }
      }
      // Matches of other competitions drop out later: they are not in the list of matches.
      for (const [matchId, , , points, bonus] of numbers.games) {
        lines.riderGames.push({ season, riderId, matchId, points, bonus });
      }
    }
  }
  return { lines, riders };
}

export async function getRecordData(
  ids: readonly string[],
  competition: RiderCompetitionId,
  nation?: string,
) {
  const [{ entries, holders }, { matches, stages, teams }, { lines, riders }] = await Promise.all([
    getHistoryPlaces(ids),
    getHistoryMatches(ids),
    riderLines(competition, nation),
  ]);
  const data: RecordData = { places: entries, matches, stages, ...lines };
  return { data, teams: new Map([...teams, ...holders]), riders: new Map([...riders, ...holders]) };
}
