import { SEASON_HISTORY } from "@/sports/speedway/data/history";
import type { SeasonId } from "@/sports/speedway/data/seasons";
import type { HistoryKind } from "@/sports/speedway/types/club-history";
import type { Trophies } from "@/sports/speedway/types/teams";
import { getHistoryPart, getHistorySeasons } from "./history-store";
import { seasonLabel } from "./roster";

/** Trophy columns of the club card; Regio has none, it only shows in the season history. */
type MedalKind = keyof Trophies;
const MEDAL_KINDS = new Set<HistoryKind>(["league", "cup", "supercup", "pairs", "fours"]);
const KIND_ORDER: HistoryKind[] = ["league", "cup", "supercup", "pairs", "fours", "regio"];
const MEDAL_BY_PLACE = { 1: "gold", 2: "silver", 3: "bronze" } as const;

const emptyMedals = () => ({ gold: 0, silver: 0, bronze: 0 });
export const emptyTrophies = (): Trophies => ({
  league: emptyMedals(),
  cup: emptyMedals(),
  supercup: emptyMedals(),
  pairs: emptyMedals(),
  fours: emptyMedals(),
});

export type ClubHistoryRow = {
  competitionId: string;
  name: string;
  kind: HistoryKind;
  place: number;
  /** Leagues only. */
  record?: { won: number; draw: number; lose: number; points: number };
};

export type ClubSeasonHistory = {
  seasonId: SeasonId;
  seasonLabel: string;
  rows: ClubHistoryRow[];
  /** Medals won in this season. */
  medals: Trophies;
};

/** Every finished season of the club, newest first. A club that took part in nothing gets an empty list. */
export async function getClubHistory(clubId: string): Promise<ClubSeasonHistory[]> {
  const stored = await Promise.all(
    (await getHistorySeasons()).map((season) => getHistoryPart(season, "club")),
  );
  const finished = [...SEASON_HISTORY, ...stored.flatMap((item) => (item ? [item] : []))];
  return finished
    .map((season): ClubSeasonHistory => {
      const rows: ClubHistoryRow[] = [];
      const medals = emptyTrophies();

      for (const competition of season.competitions) {
        const entry = competition.places.find((place) => place.teamId === clubId);
        if (!entry) continue;

        rows.push({
          competitionId: competition.id,
          name: competition.name,
          kind: competition.kind,
          place: entry.place,
          ...(entry.points !== undefined && {
            record: {
              won: entry.won ?? 0,
              draw: entry.draw ?? 0,
              lose: entry.lose ?? 0,
              points: entry.points,
            },
          }),
        });

        const medal = MEDAL_BY_PLACE[entry.place as 1 | 2 | 3];
        if (medal && MEDAL_KINDS.has(competition.kind))
          medals[competition.kind as MedalKind][medal] += 1;
      }

      rows.sort(
        (a, b) =>
          KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name),
      );
      return {
        seasonId: season.seasonId as SeasonId,
        seasonLabel: seasonLabel(season.seasonId as SeasonId),
        rows,
        medals,
      };
    })
    .reverse();
}

/** Medals of the club over all finished seasons (the trophy case of the card and of the aside). */
export async function getClubMedals(clubId: string): Promise<Trophies> {
  const total = emptyTrophies();
  for (const season of await getClubHistory(clubId)) {
    for (const kind of Object.keys(total) as MedalKind[]) {
      for (const medal of ["gold", "silver", "bronze"] as const)
        total[kind][medal] += season.medals[kind][medal];
    }
  }
  return total;
}
