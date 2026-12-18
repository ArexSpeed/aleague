import type { SeasonArchive } from "../archive/types";

export type CarryOver = {
  /**
   * Top 3 of the Grand Prix table of each division, best first: they start the next GP without the GPE.
   * A rider who is too old for the junior division next season is left out, and his place goes to the GPE.
   */
  grandPrixTop: Record<"junior" | "open", string[]>;
  /** Junior top-3 riders who were left out because they are over the junior age next season. */
  grandPrixDropped: string[];
  /** Winner of the SuperCup: the `defender` place of the next one. */
  superCupDefender: string;
};

const GP_TOP = 3;

/** How old a rider is in the next season, and the oldest age of the junior division. */
export type CarryOverRules = {
  ageNext: (riderId: string) => number;
  juniorMaxAge: number;
};

function finished(archive: SeasonArchive, id: string) {
  const competition = archive.competitions.find((c) => c.id === id);
  if (!competition) throw new Error(`Archive has no competition "${id}"`);
  if (!competition.complete) throw new Error(`"${id}" is not finished`);
  return competition;
}

export function carryOverOf(archive: SeasonArchive, rules: CarryOverRules): CarryOver {
  const top = (division: "junior" | "open") => {
    const places = finished(archive, `individual-gp-${division}`).places.slice(0, GP_TOP);
    if (places.length < GP_TOP)
      throw new Error(`Grand Prix ${division}: fewer than ${GP_TOP} places`);
    return places.map((place) => place.teamId);
  };
  const junior = top("junior");
  // Only the top 3 count: a rider who is out is not replaced by the 4th of the table, the GPE fills the place.
  const stillJunior = junior.filter((id) => rules.ageNext(id) <= rules.juniorMaxAge);
  const winner = finished(archive, "cup-supercup").places.find((place) => place.place === 1);
  if (!winner) throw new Error("SuperCup has no winner");
  return {
    grandPrixTop: { junior: stillJunior, open: top("open") },
    grandPrixDropped: junior.filter((id) => !stillJunior.includes(id)),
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
