import { RIDERS } from "@/sports/speedway/data/season";
import { overall } from "@/sports/speedway/engine/v1";
import { autoPickSquad, eligibleRiders } from "@/sports/speedway/sim/national-squad";
import { getSquad } from "@/sports/speedway/sim/national-squad-store";
import type { SquadKind } from "@/sports/speedway/types/national-squad";

type RawRider = (typeof RIDERS)[number];

const RIDER_BY_ID = new Map(RIDERS.map((rider) => [rider.id, rider]));

/** A rider as the squad list and the Select squad dialog show him. */
export type SquadRiderView = {
  id: string;
  name: string;
  age: number;
  role: string;
  overall: number;
  club: string;
};

const toView = (rider: RawRider): SquadRiderView => ({
  id: rider.id,
  name: `${rider.firstName} ${rider.lastName}`,
  age: rider.age,
  role: rider.age <= 19 ? "Junior U19" : rider.age <= 21 ? "Junior U21" : "Senior",
  overall: Math.round(overall(rider) * 10) / 10,
  club: rider.club,
});

export type NationSquadView = {
  /** The squad in use (saved or automatic), strongest first for the automatic one. */
  riders: SquadRiderView[];
  /** True when nobody saved a squad: the list is the automatic pick. */
  auto: boolean;
  /** Everyone who can be picked (the Select squad dialog), strongest first. */
  candidates: SquadRiderView[];
  autoIds: string[];
};

export async function getNationSquadView(
  nationCode: string,
  kind: SquadKind,
): Promise<NationSquadView> {
  const { riderIds, auto } = await getSquad(nationCode, kind);
  return {
    riders: riderIds.map((id) => toView(RIDER_BY_ID.get(id)!)),
    auto,
    candidates: eligibleRiders(nationCode, kind).map(toView),
    autoIds: autoPickSquad(nationCode, kind),
  };
}
