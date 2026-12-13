import { CLUB_BY_REF } from "@/sports/speedway/data/season";
import { overall, surfaceOf } from "@/sports/speedway/engine/v1";
import type { TournamentDef } from "../../types/tournaments";
import { clubRiders, toEngineRider } from "../match-setup";
import type { MatchViewContext } from "../team-event/view";
import type { ResolvedGroup } from "./rounds";
import { tournamentEventFixture, tournamentHost } from "./setup";

/** What the shared match page needs to show a club tournament match. */
export function tournamentViewContext(
  def: TournamentDef,
  roundIndex: number,
  group: ResolvedGroup,
  ranking: readonly string[],
): MatchViewContext {
  const round = def.rounds[roundIndex]!;
  const hostId = group.clubIds ? tournamentHost(group.clubIds, ranking) : null;
  const host = hostId ? CLUB_BY_REF.get(hostId) : undefined;
  const isFinal = round.groupCount === 1;
  const competition = def.competition === "tournaments-pairs" ? "pairs" : "fours";

  return {
    fixture: tournamentEventFixture(def, group.fixtureId, hostId ?? ""),
    head: {
      tag: `tournaments-${competition}`,
      competition,
      category: "senior",
      title: isFinal ? def.name : `${def.name} · Group ${group.number}`,
      label: round.label,
      host: { code: host?.short ?? "", name: host?.name ?? "Best ranked club" },
      track: {
        name: host?.stadium.name ?? "–",
        trackLength: host?.stadium.trackLength ?? 0,
        surface: surfaceOf(host?.stadium.surface ?? "Medium"),
      },
      advancing: round.advancePerGroup,
    },
    teamOf: (clubId) => {
      const club = CLUB_BY_REF.get(clubId)!;
      return { code: club.short, name: club.name, color: club.color };
    },
    candidatesOf: (clubId) =>
      clubRiders(clubId)
        .map((rider) => ({
          id: rider.id,
          firstName: rider.firstName,
          lastName: rider.lastName,
          age: rider.age,
          overall: Math.round(overall(toEngineRider(rider))),
        }))
        .sort((a, b) => b.overall - a.overall),
    waitingFor: group.clubIds
      ? []
      : Array.from(
          { length: round.groupSize },
          (_, i) => `Qualifier ${i + 1} from ${def.rounds[roundIndex - 1]!.label}`,
        ),
  };
}
