import type { SeasonArchive } from "../archive/types";

export type ClubPlacing = { id: string; leagueId: string; group?: string };

export type MovementRule = {
  from: string;
  to: string;
  ranks: readonly number[];
};

export type ClubMove = {
  clubId: string;
  place: number;
  from: string;
  to: string;
};

export function computeMovement(
  archive: SeasonArchive,
  rules: readonly MovementRule[],
  clubs: readonly ClubPlacing[],
): ClubMove[] {
  const moves: ClubMove[] = [];

  for (const rule of rules) {
    const competition = archive.competitions.find((item) => item.id === rule.from);
    if (!competition) throw new Error(`Archive has no competition "${rule.from}"`);
    if (!competition.complete) throw new Error(`"${rule.from}" is not finished`);

    const first = rule.ranks[0];
    const last = rule.ranks[1] ?? first;
    for (let place = first; place <= last; place++) {
      const placing = competition.places.find((item) => item.place === place);
      if (!placing) throw new Error(`${rule.from}: no place ${place}`);
      const club = clubs.find(
        (item) => item.id === placing.teamId && item.leagueId === rule.from,
      );
      if (!club) throw new Error(`${placing.teamId} is not in ${rule.from}`);
      moves.push({ clubId: club.id, place, from: rule.from, to: rule.to });
    }
  }

  if (new Set(moves.map((move) => move.clubId)).size !== moves.length) {
    throw new Error("A club has more than one movement");
  }
  return moves;
}

export function applyMovement<C extends ClubPlacing>(
  clubs: readonly C[],
  moves: readonly ClubMove[],
): C[] {
  const destinations = new Map(moves.map((move) => [move.clubId, move.to]));
  return clubs.map((club) =>
    destinations.has(club.id)
      ? { ...club, leagueId: destinations.get(club.id)! }
      : { ...club },
  );
}
