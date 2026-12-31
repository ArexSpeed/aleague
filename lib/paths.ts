/** URL helpers. Every page of the app lives under /<sport>/... */
export function sportPath(sport: string, path = ""): string {
  return path ? `/${sport}/${path}` : `/${sport}`;
}

export function matchPath(sport: string, matchId: string): string {
  return sportPath(sport, `matches/${matchId}`);
}

export type CompetitionsHrefParams = {
  sport: string;
  kind?: string;
  group?: string;
  competition?: string;
  country?: string;
  category?: string;
  division?: string;
  tab?: string;
  round?: string;
  team?: string;
  rider?: string;
  match?: string;
  matchday?: number;
  panel?: string;
  view?: string;
  venue?: string;
  schedule?: string;
  metrics?: string;
  source?: string;
  preview?: string;
  /** Finished season shown in the History tab (its number). */
  season?: string;
  /** Page-specific params without their own field, e.g. Stats filters. */
  extra?: Record<string, string | undefined>;
};

export function competitionsHref(params: CompetitionsHrefParams): string {
  const qs = new URLSearchParams();
  if (params.kind && params.kind !== "league") qs.set("kind", params.kind);
  if (params.group) qs.set("group", params.group);
  if (params.competition) qs.set("competition", params.competition);
  if (params.country) qs.set("country", params.country);
  if (params.category) qs.set("category", params.category);
  if (params.division) qs.set("division", params.division);
  for (const key of [
    "tab",
    "round",
    "team",
    "rider",
    "match",
    "panel",
    "view",
    "venue",
    "schedule",
    "metrics",
    "source",
    "preview",
    "season",
  ] as const) {
    const value = params[key];
    if (value) qs.set(key, String(value));
  }
  if (params.matchday !== undefined) qs.set("matchday", String(params.matchday));
  for (const [key, value] of Object.entries(params.extra ?? {})) if (value) qs.set(key, value);
  const query = qs.toString();
  const base = sportPath(params.sport, "competitions");
  return query ? `${base}?${query}` : base;
}

/** Do czasu strony klubu otwiera drużynę w asidzie ligi. Tu przełączysz na `teams/<id>`. */
export function teamPath(sport: string, teamId: string): string {
  return competitionsHref({ sport, kind: "league", tab: "table", team: teamId });
}

/**
 * Link of the first filter line (competition kind). On History it stays on History and keeps the
 * season, so a kind filter shows that kind's history instead of jumping to its Table.
 * Other tabs open the default tab of the kind, as before.
 */
export function kindHref(
  sport: string,
  kind: string,
  current: { tab?: string; season?: string },
): string {
  const history = current.tab === "history";
  return competitionsHref({
    sport,
    kind,
    ...(history ? { tab: "history", season: current.season } : {}),
  });
}
