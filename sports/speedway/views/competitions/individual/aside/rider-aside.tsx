import { matchHref } from "@/sports/speedway/api/match-links";
import type { ReactNode } from "react";

import type { IndividualTableView } from "@/sports/speedway/api/individual";
import { GRAND_PRIX_DEFINITION, INDIVIDUAL_DEFINITION } from "@/sports/speedway/data/season";
import { buildIndividualHref, type IndividualParams } from "../search-params";
import { RiderPanel } from "./rider-panel";
import type { RiderPanelData } from "./types";
import type { GrandPrixTableView } from "@/sports/speedway/api/grand-prix";

export type IndividualAside = { detail: ReactNode | null; open: boolean; closeHref: string };

/** 5 heats of the regular round and the final. */
const countryMaxPoints = () => INDIVIDUAL_DEFINITION.scoring.heatPoints[0] * 6;

/** The riders of a national cycle in table order. */
function countryRiders(table: IndividualTableView): RiderPanelData[] {
  const riderById = new Map(table.cycle.riders.map((rider) => [rider.id, rider]));
  const started = table.played.length > 0;

  return table.rows.flatMap((row) => {
    const rider = riderById.get(row.riderId);
    if (!rider) return [];
    return {
      ...rider,
      place: started ? row.rank : null,
      total: row.total,
      wins: row.wins,
      podiums: row.podiums,
      chartMax: countryMaxPoints(),
      results: row.perTournament.map((points, i) => ({
        label: `T${i + 1}`,
        href: points === null ? null : matchHref(table.tournamentIds[i]!),
        place: row.places[i] ?? null,
        points,
      })),
    };
  });
}

/**
 * On lg+ always a rider (the selected one, else the leader); the mobile drawer opens only for
 * ?rider=. `riders` come in table order.
 */
function riderAside(params: IndividualParams, riders: RiderPanelData[]): IndividualAside {
  const selected = riders.find((rider) => rider.id === params.rider);
  const rider = selected ?? riders[0];

  return {
    detail: rider ? (
      <RiderPanel
        rider={rider}
        panel={params.panel}
        hrefFor={(panel) => buildIndividualHref(params, { rider: rider.id, panel })}
      />
    ) : null,
    open: Boolean(selected),
    closeHref: buildIndividualHref(params, { rider: undefined, panel: "stats" }),
  };
}

export const getIndividualAside = (params: IndividualParams, table: IndividualTableView) =>
  riderAside(params, countryRiders(table));

/** The GP field in table order; empty while the field is not known. */
function grandPrixRiders(table: GrandPrixTableView): RiderPanelData[] {
  const riderById = new Map(table.riders.map((rider) => [rider.id, rider]));
  const started = table.played.length > 0;

  return table.rows.flatMap((row) => {
    const rider = riderById.get(row.riderId);
    if (!rider) return [];
    return {
      ...rider,
      place: started ? row.rank : null,
      total: row.total,
      wins: row.wins,
      podiums: row.podiums,
      chartMax: GRAND_PRIX_DEFINITION.roundPoints[0]!,
      results: row.perRound.map((points, i) => {
        const id = table.roundLinks[i];
        return {
          label: `R${i + 1}`,
          href: id ? matchHref(id) : null,
          place: row.places[i] ?? null,
          score: row.scores[i] ?? null,
          points,
        };
      }),
    };
  });
}

export const getGrandPrixAside = (params: IndividualParams, table: GrandPrixTableView) =>
  riderAside(params, grandPrixRiders(table));
