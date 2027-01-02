import { SEASON_IDS, type SeasonId } from "@/sports/speedway/data/seasons";
import { JUNIOR_MAX_AGE } from "@/sports/speedway/engine/v1/squad";
import { squadGaps } from "@/sports/speedway/sim/transfers/rules";
import { readTransfers, type Transfer } from "@/sports/speedway/sim/transfers/store";
import type { RosterRider } from "@/sports/speedway/types/roster";
import type { ClubTransfers, TransferRider, TransferTile } from "@/sports/speedway/types/transfers";
import { getSkillAverage } from "@/sports/speedway/views/competitions/shared/stats/skill-average";
import { getSeasonSquads, seasonLabel } from "./roster";

/** Short name of a club of the season; "FA" = free agent. */
function shortNames(clubs: readonly { id: string; short: string }[]) {
  const byId = new Map(clubs.map((club) => [club.id, club.short]));
  return (clubId: string) => (clubId === "" ? "FA" : (byId.get(clubId) ?? clubId));
}

function toTransferRider(
  rider: RosterRider,
  transfer: Transfer | undefined,
  shortOf: (clubId: string) => string,
): TransferRider {
  return {
    id: rider.id,
    name: `${rider.firstName} ${rider.lastName}`,
    age: rider.age,
    average: getSkillAverage(rider.skills),
    move: transfer ? { from: shortOf(transfer.from), to: shortOf(transfer.to) } : null,
  };
}

/** All teams: every club of the season with its squad, who came and who left. */
export async function getTransferBoard(season: SeasonId) {
  const [{ clubs, riders }, { transfers, failed }] = await Promise.all([
    getSeasonSquads(season),
    readTransfers(),
  ]);
  const shortOf = shortNames(clubs);
  const ofSeason = transfers.filter((transfer) => transfer.seasonId === season);
  const byRider = new Map(ofSeason.map((transfer) => [transfer.riderId, transfer]));
  const riderById = new Map(riders.map((rider) => [rider.id, rider]));

  const tiles = clubs.map((club): TransferTile => {
    const squad = riders.filter((rider) => rider.clubId === club.id);
    return {
      id: club.id,
      leagueId: club.leagueId,
      name: club.name,
      color: club.color,
      icon: club.icon,
      riders: squad
        .map((rider) => {
          const transfer = byRider.get(rider.id);
          const arrival = transfer?.to === club.id ? transfer : undefined;
          return { ...toTransferRider(rider, arrival, shortOf), roster: rider };
        })
        .sort((a, b) => b.average - a.average),
      outgoing: ofSeason
        .filter((transfer) => transfer.from === club.id)
        .flatMap((transfer) => {
          const rider = riderById.get(transfer.riderId);
          return rider ? [`${rider.firstName} ${rider.lastName}`] : [];
        }),
      ...squadGaps(
        squad.map((rider) => rider.age),
        JUNIOR_MAX_AGE,
      ),
    };
  });

  return { tiles: tiles.sort((a, b) => a.name.localeCompare(b.name)), failed };
}

/** One club (or "" = free agents): its transfers of every season, oldest season first. */
export async function getClubTransfers(clubId: string) {
  const { transfers, failed } = await readTransfers();
  const seasons = await Promise.all(
    SEASON_IDS.map(async (season): Promise<ClubTransfers> => {
      const own = transfers.filter(
        (t) => t.seasonId === season && (t.from === clubId || t.to === clubId),
      );
      const base = { season, label: seasonLabel(season) };
      if (!own.length) return { ...base, incoming: [], outgoing: [] };

      const { clubs, riders } = await getSeasonSquads(season);
      const shortOf = shortNames(clubs);
      const riderById = new Map(riders.map((rider) => [rider.id, rider]));
      const rows = (list: Transfer[]) =>
        list
          .flatMap((transfer) => {
            const rider = riderById.get(transfer.riderId);
            return rider ? [toTransferRider(rider, transfer, shortOf)] : [];
          })
          .sort((a, b) => b.average - a.average);

      return {
        ...base,
        incoming: rows(own.filter((t) => t.to === clubId)),
        outgoing: rows(own.filter((t) => t.from === clubId)),
      };
    }),
  );
  return { seasons, failed };
}
