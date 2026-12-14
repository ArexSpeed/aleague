import type {
  SuperCupDefinition,
  SuperCupReserve,
  SuperCupSource,
} from "@/sports/speedway/types/supercup";

/** The 16 clubs of the SuperCup and why they are in (docs/competitions/supercup.md). Pure. */

/** A club id; `null` = the source is settled and gives nobody; `undefined` = not decided yet. */
export type SourceValue = string | null | undefined;

export type QualificationInputs = {
  /** Final table of a league as club ids, first = champion. Missing until the league is finished. */
  leagues: Record<string, readonly string[] | undefined>;
  defender: SourceValue;
  /** Places 1-4 of the Cup: [winner, finalist, third, fourth]. */
  cup: readonly [SourceValue, SourceValue, SourceValue, SourceValue];
  /** Winners of the Regio groups 1-8. */
  regio: readonly SourceValue[];
  pairs: SourceValue;
  fours: SourceValue;
  /** Temporary until the club ranking exists. TODO: club ranking. */
  ranking: readonly string[] | undefined;
};

export type SuperCupPlace = {
  /** Slot id from the definition. */
  id: string;
  clubId: string | null;
  /** Every way the club qualified; for an open place the source it waits for. */
  reasons: string[];
  status: "qualified" | "filled" | "pending";
};

export type SuperCupField = {
  places: SuperCupPlace[];
  complete: boolean;
  /** Sources still to be decided, e.g. "Cup winner", "Regio winners". */
  missing: string[];
};

export const leagueName = (leagueId: string) =>
  leagueId
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

function sourceLabel(source: SuperCupSource): string {
  switch (source.type) {
    case "league-champion":
      return `${leagueName(source.leagueId)} champion`;
    case "defender":
      return "SuperCup holder";
    case "cup-winner":
      return "Cup winner";
    case "regio-winner":
      return `Regio ${source.group} winner`;
    case "pairs-winner":
      return "Pairs winner";
    case "fours-winner":
      return "Fours winner";
  }
}

function sourceValue(source: SuperCupSource, inputs: QualificationInputs): SourceValue {
  switch (source.type) {
    case "league-champion": {
      const table = inputs.leagues[source.leagueId];
      return table ? (table[0] ?? null) : undefined;
    }
    case "defender":
      return inputs.defender;
    case "cup-winner":
      return inputs.cup[0];
    case "regio-winner":
      return inputs.regio[source.group - 1];
    case "pairs-winner":
      return inputs.pairs;
    case "fours-winner":
      return inputs.fours;
  }
}

/** Candidates of one reserve entry with the reason shown in the view; undefined = not known yet. */
function reserveCandidates(
  entry: SuperCupReserve,
  inputs: QualificationInputs,
): { clubId: string; reason: string }[] | undefined {
  switch (entry.type) {
    case "league-place": {
      const table = inputs.leagues[entry.leagueId];
      if (!table) return undefined;
      const clubId = table[entry.place - 1];
      const reason = `Fill: ${leagueName(entry.leagueId)} ${ordinal(entry.place)}`;
      return clubId ? [{ clubId, reason }] : [];
    }
    case "cup-place": {
      const clubId = inputs.cup[entry.place - 1];
      if (clubId === undefined) return undefined;
      return clubId ? [{ clubId, reason: `Fill: Cup ${ordinal(entry.place)}` }] : [];
    }
    case "club-ranking":
      return inputs.ranking?.map((clubId, i) => ({
        clubId,
        reason: `Fill: club ranking ${ordinal(i + 1)}`,
      }));
  }
}

export function resolveSuperCupField(
  definition: SuperCupDefinition,
  inputs: QualificationInputs,
): SuperCupField {
  if (definition.testField.length > 0) {
    return {
      places: definition.testField.map((clubId, i) => ({
        id: definition.slots[i]!.id,
        clubId,
        reasons: ["Test field"],
        status: "qualified",
      })),
      complete: true,
      missing: [],
    };
  }

  const taken = new Map<string, SuperCupPlace>();
  const missing = new Set<string>();

  const places = definition.slots.map(({ id, source }): SuperCupPlace => {
    const value = sourceValue(source, inputs);
    const label = sourceLabel(source);

    if (value === undefined) {
      missing.add(source.type === "regio-winner" ? "Regio winners" : label);
      return { id, clubId: null, reasons: [label], status: "pending" };
    }
    const already = value === null ? undefined : taken.get(value);
    if (value === null || already) {
      // The club keeps its first place and collects the reason; this place is free for the reserve.
      already?.reasons.push(label);
      return { id, clubId: null, reasons: ["Reserve"], status: "pending" };
    }
    const place: SuperCupPlace = { id, clubId: value, reasons: [label], status: "qualified" };
    taken.set(value, place);
    return place;
  });

  // Free places are filled only once every source is decided, otherwise their number is unknown.
  if (missing.size === 0) {
    const free = places.filter((place) => place.clubId === null);
    for (const entry of definition.reserve) {
      if (free.length === 0) break;
      const candidates = reserveCandidates(entry, inputs);
      if (!candidates) {
        missing.add(entry.type === "club-ranking" ? "Club ranking" : "Reserve results");
        break;
      }
      for (const { clubId, reason } of candidates) {
        if (taken.has(clubId)) continue;
        const place = free.shift();
        if (!place) break;
        Object.assign(place, { clubId, reasons: [reason], status: "filled" });
        taken.set(clubId, place);
      }
    }
  }

  return {
    places,
    complete: places.every((place) => place.clubId !== null),
    missing: [...missing],
  };
}
