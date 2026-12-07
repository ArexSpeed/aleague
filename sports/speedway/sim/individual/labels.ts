import {
  formatHeat,
  INDIVIDUAL_16,
  regularHeats,
  type FormatHeat,
  type HeatSource,
  type IndividualFormat,
} from "./format";

/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function semifinalIndex(heat: FormatHeat, format: IndividualFormat) {
  const semifinals = format.heats.filter((item) => item.stage === "semifinal");
  return {
    index: semifinals.findIndex((item) => item.number === heat.number) + 1,
    count: semifinals.length,
  };
}

export function heatTitle(number: number, format: IndividualFormat = INDIVIDUAL_16): string {
  const heat = formatHeat(number, format);
  if (heat?.stage === "semifinal") {
    const { index, count } = semifinalIndex(heat, format);
    return count > 1 ? `Semi-final ${index}` : "Semi-final";
  }
  return heat?.stage === "final" ? "Final" : `Heat ${number}`;
}

export function heatShort(number: number, format: IndividualFormat = INDIVIDUAL_16): string {
  const heat = formatHeat(number, format);
  if (heat?.stage === "semifinal") {
    const { index, count } = semifinalIndex(heat, format);
    return count > 1 ? `SF${index}` : "SF";
  }
  return heat?.stage === "final" ? "F" : String(number);
}

/** Where a rider of a heat comes from: "No. 7", "3rd after heat 20", "Winner of Semi-final". */
export function sourceLabel(source: HeatSource, format: IndividualFormat = INDIVIDUAL_16): string {
  switch (source.kind) {
    case "start-number":
      return `No. ${source.number}`;
    case "regular-rank":
      return `${ordinal(source.rank)} after heat ${regularHeats(format).length}`;
    case "semifinal-place": {
      const semifinal = source.heat === undefined ? "Semi-final" : heatTitle(source.heat, format);
      return source.place === 1
        ? `Winner of ${semifinal}`
        : `${ordinal(source.place)} of ${semifinal}`;
    }
  }
}
