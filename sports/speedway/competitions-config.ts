import { COMPETITION_KEYS, type CompetitionKey } from "./competition-keys";

export type CompetitionKind = "league" | "nation" | "cup" | "individual" | "tournaments";

export type CompetitionFilterOption = {
  id: string;
  label: string;
};

export type CompetitionFilterLine = {
  parameter: "group" | "competition" | "country" | "category" | "division";
  label: string;
  options: readonly CompetitionFilterOption[];
  dependsOn?: "competition";
  onlyWhen?: string;
};

export type CompetitionKindConfig = {
  id: CompetitionKind;
  label: string;
  lines: readonly CompetitionFilterLine[];
  tabs: readonly CompetitionFilterOption[];
  defaultParams: Record<string, string>;
  leagueKind: boolean;
};

export const COMMON_TABS = [
  { id: "table", label: "Table" },
  { id: "fixtures", label: "Fixtures" },
  { id: "stats", label: "Stats" },
  { id: "history", label: "History" },
] as const;

export const LEAGUE_GROUPS = [
  { id: "gold-west", label: "West" },
  { id: "gold-east", label: "East" },
  { id: "silver-west", label: "West" },
  { id: "silver-east", label: "East" },
] as const;

export const NATION_GROUPS = [
  { id: "league", label: "League" },
  { id: "junior", label: "Junior" },
  { id: "games", label: "Games" },
  { id: "fours", label: "4Teams" },
  { id: "pairs", label: "Pairs" },
] as const;

export const COUNTRY_OPTIONS = [
  { id: "ark", label: "ARK" },
  { id: "mon", label: "MON" },
  { id: "cel", label: "CEL" },
  { id: "cos", label: "COS" },
  { id: "arv", label: "ARV" },
  { id: "riv", label: "RIV" },
  { id: "rot", label: "ROT" },
  { id: "got", label: "GOT" },
] as const;

/** Last filter line of Individual: the 8 national cycles, then the Grand Prix qualifier and the GP. */
export const GRAND_PRIX_FIELDS = [
  { id: "gpe", label: "GPE" },
  { id: "gp", label: "GP" },
] as const;

export const INDIVIDUAL_FIELD_OPTIONS = [...COUNTRY_OPTIONS, ...GRAND_PRIX_FIELDS] as const;

const leagueLines = (
  options: readonly CompetitionFilterOption[],
): readonly CompetitionFilterLine[] => [{ parameter: "group", label: "Group", options }];

export const COMPETITION_KINDS = [
  {
    id: "league",
    label: "League",
    lines: leagueLines(LEAGUE_GROUPS),
    tabs: COMMON_TABS,
    defaultParams: { kind: "league", group: "gold-west", tab: "table" },
    leagueKind: true,
  },
  {
    id: "nation",
    label: "Nation",
    lines: leagueLines(NATION_GROUPS),
    tabs: COMMON_TABS,
    defaultParams: { kind: "nation", group: "league", tab: "table" },
    leagueKind: true,
  },
  {
    id: "cup",
    label: "Cup",
    lines: [
      {
        parameter: "competition",
        label: "Cup",
        options: [
          { id: "cup", label: "Cup" },
          { id: "supercup", label: "SuperCup" },
        ],
      },
    ],
    tabs: COMMON_TABS,
    defaultParams: { kind: "cup", competition: "cup", tab: "table" },
    leagueKind: false,
  },
  {
    id: "individual",
    label: "Individual",
    lines: [
      {
        parameter: "division",
        label: "Division",
        options: [
          { id: "junior", label: "Junior" },
          { id: "open", label: "Open" },
        ],
      },
      {
        parameter: "country",
        label: "Country",
        options: INDIVIDUAL_FIELD_OPTIONS,
      },
    ],
    tabs: COMMON_TABS,
    defaultParams: {
      kind: "individual",
      competition: "country",
      country: "ark",
      division: "open",
      tab: "table",
    },
    leagueKind: false,
  },
  {
    id: "tournaments",
    label: "Tournaments",
    lines: [
      {
        parameter: "competition",
        label: "Tournament",
        options: [
          { id: "pairs", label: "Pairs" },
          { id: "fours", label: "Fours" },
          { id: "regio", label: "Regio" },
        ],
      },
    ],
    tabs: COMMON_TABS,
    defaultParams: { kind: "tournaments", competition: "pairs", tab: "table" },
    leagueKind: false,
  },
] as const satisfies readonly CompetitionKindConfig[];

export function getCompetitionKind(kind: string | undefined): CompetitionKindConfig {
  const found = COMPETITION_KINDS.find((item) => item.id === kind?.toLowerCase());
  return found ?? COMPETITION_KINDS[0];
}

export function isCompetitionKey(value: string | undefined): value is CompetitionKey {
  return COMPETITION_KEYS.some((key) => key === value);
}
/**
 * What the club aside counts: the competition whose matches feed its Stats, Games and Riders tabs.
 * More competitions (Fours, Pairs, ...) join this list when their matches have results.
 */
export const CLUB_STATS_SOURCES = ["league", "cup", "tournaments"] as const;
export type ClubStatsSource = (typeof CLUB_STATS_SOURCES)[number];

/** Labels of the aside selector. */
export const CLUB_STATS_SOURCE_LABELS: Record<ClubStatsSource, string> = {
  league: "League",
  cup: "Cup",
  tournaments: "Tournaments",
};

/**
 * Competitions of the Nations page (?competition=). Seniors and juniors of 4Teams and Pairs are one
 * competition here, the Seniors / Juniors line (?category=) tells them apart.
 */
export const NATION_COMPETITIONS = ["league", "junior", "games", "fours", "pairs"] as const;
export type NationCompetition = (typeof NATION_COMPETITIONS)[number];

/**
 * What the nation aside counts: the nation competition whose matches feed its Stats, Games and Riders tabs.
 * Here seniors and juniors are separate sources (the selector has no category line).
 */
export const NATION_STATS_SOURCES = [
  "league",
  "junior",
  "games",
  "fours",
  "junior-fours",
  "pairs",
  "junior-pairs",
] as const;
export type NationStatsSource = (typeof NATION_STATS_SOURCES)[number];

/** Labels of the nation aside selector. */
export const NATION_STATS_SOURCE_LABELS: Record<NationStatsSource, string> = {
  league: "League",
  junior: "Junior",
  games: "Games",
  fours: "4Teams",
  "junior-fours": "4Teams Junior",
  pairs: "Pairs",
  "junior-pairs": "Pairs Junior",
};

export type AsideSource = ClubStatsSource | NationStatsSource;
