import { formatHeat, regularHeats, type HeatSource } from "./format";

/** 1st, 2nd, 3rd, 4th ... 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Heat 7", "Semi-final" or "Final". */
export function heatTitle(number: number): string {
  const stage = formatHeat(number)?.stage;
  return stage === "semifinal" ? "Semi-final" : stage === "final" ? "Final" : `Heat ${number}`;
}

/** Short mark for the heat picker: the number, "SF" or "F". */
export function heatShort(number: number): string {
  const stage = formatHeat(number)?.stage;
  return stage === "semifinal" ? "SF" : stage === "final" ? "F" : String(number);
}

/** Where a rider of a heat comes from: "No. 7", "3rd after heat 20", "Winner of Semi-final". */
export function sourceLabel(source: HeatSource): string {
  switch (source.kind) {
    case "start-number":
      return `No. ${source.number}`;
    case "regular-rank":
      return `${ordinal(source.rank)} after heat ${regularHeats().length}`;
    case "semifinal-place":
      return source.place === 1 ? "Winner of Semi-final" : `${ordinal(source.place)} of Semi-final`;
  }
}
