import type { SeasonArchive } from "../archive/types";

export type CarryOver = {
  grandPrixTop: Record<"junior" | "open", string[]>;
  superCupDefender: string;
};

const GP_TOP = 3;

function finished(archive: SeasonArchive, id: string) {
  const competition = archive.competitions.find((c) => c.id === id);
  if (!competition) throw new Error(`Archive has no competition "${id}"`);
  if (!competition.complete) throw new Error(`"${id}" is not finished`);
  return competition;
}

export function carryOverOf(archive: SeasonArchive): CarryOver {
  const top = (division: "junior" | "open") => {
    const places = finished(archive, `individual-gp-${division}`).places.slice(0, GP_TOP);
    if (places.length < GP_TOP) throw new Error(`Grand Prix ${division}: fewer than ${GP_TOP} places`);
    return places.map((place) => place.teamId);
  };
  const winner = finished(archive, "cup-supercup").places.find((place) => place.place === 1);
  if (!winner) throw new Error("SuperCup has no winner");
  return {
    grandPrixTop: { junior: top("junior"), open: top("open") },
    superCupDefender: winner.teamId,
  };
}

export type RankedClub = { id: string; leagueId: string };

export function previousRankKeys(
  archive: SeasonArchive,
  clubs: readonly RankedClub[],
  levelOf: (leagueId: string) => number,
): Map<string, number> {
  const keys = new Map<string, number>();
  for (const club of clubs) {
    const league = finished(archive, club.leagueId);
    const place = league.places.find((p) => p.teamId === club.id)?.place;
    if (!place) throw new Error(`${club.id} has no place in ${club.leagueId}`);
    keys.set(club.id, levelOf(club.leagueId) * 1000 + place);
  }
  return keys;
}
