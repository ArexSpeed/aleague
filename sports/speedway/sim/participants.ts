import { CLUB_BY_REF, NATIONS } from "@/sports/speedway/data/season";
import { seasonMap } from "@/sports/speedway/data/current-season";

export type ParticipantKind = "club" | "nation";

export type Participant = {
  kind: ParticipantKind;
  /** Club id, or the nation's 3-letter code (the ref fixtures use). */
  id: string;
  name: string;
  subName: string;
  short: string;
  color: string;
  icon: string;
  stadium: { name: string; city: string; trackLength: number; surface: string };
};

/** TODO: real stadium/track data. Until nations.json has a track, national matches ride on this one. */
export const NATION_DEFAULT_TRACK = { trackLength: 310, surface: "Medium" } as const;

const NATION_BY_CODE = seasonMap(() => NATIONS.map((nation) => [nation.code, nation]));

export const isNationCompetition = (competitionId: string) => competitionId.startsWith("nation-");

/**
 * Who plays in a fixture. The competition decides where to look: `nation-*` only in NATIONS (by code),
 * everything else only in clubs (by id or short). So a nation code and a club ref can never be confused.
 */
export function participantOf(competitionId: string, ref: string): Participant | null {
  if (isNationCompetition(competitionId)) {
    const nation = NATION_BY_CODE.get(ref);
    if (!nation) return null;
    return {
      kind: "nation",
      id: nation.code,
      name: nation.name,
      subName: "",
      short: nation.code,
      color: nation.color,
      icon: nation.code,
      stadium: {
        name: nation.stadiumName ?? `${nation.name} National Stadium`,
        city: nation.name,
        trackLength: nation.trackLength ?? NATION_DEFAULT_TRACK.trackLength,
        surface: nation.surface ?? NATION_DEFAULT_TRACK.surface,
      },
    };
  }

  const club = CLUB_BY_REF.get(ref);
  if (!club) return null;
  return {
    kind: "club",
    id: club.id,
    name: club.name,
    subName: club.subName,
    short: club.short,
    color: club.color,
    icon: club.icon,
    stadium: {
      name: club.stadium.name,
      city: club.city,
      trackLength: club.stadium.trackLength,
      surface: club.stadium.surface,
    },
  };
}
