import { CURRENT_FILES } from "@/sports/speedway/data/seasons";
import { CLUB_BY_REF, REGIO_DEFINITION, REGIO_GROUPS } from "@/sports/speedway/data/season";
import { overall, surfaceOf } from "@/sports/speedway/engine/v1";
import type { RegioFixture } from "../../types/regio";
import { clubRiders, toEngineRider } from "../match-setup";
import type { MatchViewContext } from "../team-event/view";
import { seasonMap } from "@/sports/speedway/data/current-season";

const REGION_NAME = seasonMap(() =>
  CURRENT_FILES.regions.map((region) => [region.id, region.name]),
);
const ORDINALS = ["1st", "2nd", "3rd", "4th"];

/** What the shared match page needs to show a Regio match; `clubIds` null = the final waits for its group. */
export function regioViewContext(
  fixture: RegioFixture,
  clubIds: readonly string[] | null,
): MatchViewContext {
  const group = REGIO_GROUPS.find((item) => item.number === fixture.group)!;
  const region = REGION_NAME.get(group.regionId) ?? group.regionId;
  const host = clubIds ? CLUB_BY_REF.get(clubIds[0]!) : undefined;
  const round = REGIO_DEFINITION.rounds.find((item) => item.id === fixture.round);

  return {
    fixture: {
      id: fixture.id,
      competitionId: fixture.competition,
      matchFormat: REGIO_DEFINITION.matchFormat,
      host: host?.id ?? "",
    },
    head: {
      tag: "tournaments-regio",
      competition: "regio",
      category: "senior",
      title: `Regio · Group ${group.number} ${region}`,
      label: round?.label ?? REGIO_DEFINITION.final.label,
      host: { code: host?.short ?? "", name: host?.name ?? "1st of the group table" },
      track: {
        name: host?.stadium.name ?? "–",
        trackLength: host?.stadium.trackLength ?? 0,
        surface: surfaceOf(host?.stadium.surface ?? "Medium"),
      },
      advancing: 0,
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
    waitingFor: clubIds
      ? []
      : ORDINALS.map((place) => `${place} in the Group ${group.number} table`),
  };
}
