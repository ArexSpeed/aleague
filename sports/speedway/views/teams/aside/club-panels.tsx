import { InfoCard, InfoRow } from "@/components/data/info-card";
import { LinkSelect } from "@/components/toggle/link-select";
import { cn } from "@/lib/utils";
import {
  getClubHistory,
  getClubMedals,
  type ClubHistoryRow,
} from "@/sports/speedway/api/club-history";
import { getClubPanelData } from "@/sports/speedway/api/club-panel";
import { getRoster } from "@/sports/speedway/api/roster";
import {
  CLUB_STATS_SOURCE_LABELS,
  CLUB_STATS_SOURCES,
} from "@/sports/speedway/competitions-config";
import { CURRENT_SEASON_ID } from "@/sports/speedway/data/seasons";
import type { ClubCardData } from "@/sports/speedway/types/teams";
import { EventStats } from "@/sports/speedway/views/competitions/shared/aside/team/event-stats";
import { TeamStats } from "@/sports/speedway/views/competitions/shared/aside/team/team-stats";
import { getSkillAverage } from "@/sports/speedway/views/competitions/shared/stats/riders-columns";
import { TrophyCase } from "../clubs/trophy-case";
import { buildTeamsHref, type TeamsParams } from "../teams-params";

const dash = "—";

/** Only what the data has: the club files hold no coach, founding year or track record, so none is shown. */
export function ClubInfoPanel({ club }: { club: ClubCardData }) {
  return (
    <div className="space-y-3">
      <InfoCard title="Club">
        <InfoRow label="Full name">{club.fullName ?? dash}</InfoRow>
        <InfoRow label="Short">{club.short}</InfoRow>
        <InfoRow label="City">{club.city ?? dash}</InfoRow>
        <InfoRow label="Region">{club.region ?? dash}</InfoRow>
        <InfoRow label="League">{club.leagueLabel}</InfoRow>
      </InfoCard>

      <InfoCard title="Stadium & track">
        <InfoRow label="Stadium">{club.stadium?.name ?? dash}</InfoRow>
        <InfoRow label="Capacity">
          {club.stadium?.capacity?.toLocaleString("en-US") ?? dash}
        </InfoRow>
        <InfoRow label="Track length">
          <span className="text-brand">
            {club.trackLength !== undefined ? `${club.trackLength} m` : dash}
          </span>
        </InfoRow>
        <InfoRow label="Surface">{club.surface ?? dash}</InfoRow>
      </InfoCard>
    </div>
  );
}

/** Riders of the club in the current season (with saved edits), best average skill first. */
export async function ClubRidersPanel({ clubId }: { clubId: string }) {
  const { riders } = await getRoster(CURRENT_SEASON_ID, clubId);
  const sorted = [...riders].sort((a, b) => getSkillAverage(b.skills) - getSkillAverage(a.skills));

  if (sorted.length === 0) {
    return (
      <p className="text-fg-faint pt-4 text-center text-sm font-semibold">
        Squad not announced yet
      </p>
    );
  }

  return (
    <ul className="space-y-1.5">
      {sorted.map((rider) => {
        const { strength, technique, fighting, reflex, condition } = rider.skills;
        return (
          <li
            key={rider.id}
            className="border-line bg-surface flex items-center gap-3 rounded-xl border px-3 py-2"
          >
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-fg truncate text-sm font-black uppercase">
                {rider.firstName} {rider.lastName}
              </span>
              <span className="text-fg-faint truncate text-[11px] font-semibold">
                S {strength} · T {technique} · F {fighting} · R {reflex} · C {condition}
              </span>
            </span>
            <span className="bg-fg/5 text-fg-muted rounded-md px-2 py-1 text-[11px] font-black">
              {rider.age} y
            </span>
            <span className="bg-brand text-brand-foreground rounded-md px-2 py-1 text-[11px] font-black">
              {getSkillAverage(rider.skills).toFixed(1)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The same numbers as the Stats tab of the Competition aside, for the current season. */
export async function ClubStatsPanel({ clubId, params }: { clubId: string; params: TeamsParams }) {
  const data = await getClubPanelData(clubId, params.source);
  if (!data) return null;

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
        <span className="text-fg-faint text-[10px] font-bold tracking-wider uppercase">
          Competition
        </span>
        <LinkSelect
          label="Competition"
          value={params.source}
          options={CLUB_STATS_SOURCES.map((source) => ({
            value: source,
            label: CLUB_STATS_SOURCE_LABELS[source],
            href: buildTeamsHref(params, { source }),
          }))}
        />
      </div>
      {data.event ? (
        <EventStats stats={data.event.stats} />
      ) : (
        <TeamStats
          place={data.place}
          stats={data.stats}
          showLeaguePoints={params.source === "league"}
        />
      )}
    </>
  );
}

function ordinal(place: number): string {
  const rest = place % 100;
  if (rest >= 11 && rest <= 13) return `${place}th`;
  return `${place}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[place % 10] ?? "th"}`;
}

const PLACE_CLASS: Record<number, string> = {
  1: "bg-rank-gold text-rank-on-light",
  2: "bg-rank-silver text-rank-on-light",
  3: "bg-rank-bronze text-rank-on-dark",
};

function HistoryLine({ row }: { row: ClubHistoryRow }) {
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm">
      <span className="text-fg min-w-0 flex-1 truncate font-semibold">{row.name}</span>
      {row.record ? (
        <span className="text-fg-muted shrink-0 text-xs font-bold">
          {row.record.won}-{row.record.draw}-{row.record.lose} · {row.record.points} pts
        </span>
      ) : null}
      <span
        className={cn(
          "w-10 shrink-0 rounded-md px-1.5 py-0.5 text-center text-xs font-black",
          PLACE_CLASS[row.place] ?? "bg-chip text-chip-foreground",
        )}
      >
        {ordinal(row.place)}
      </span>
    </li>
  );
}

/** Medals of all finished seasons, then the club's place in every competition of each season. */
export async function ClubHistoryPanel({ clubId }: { clubId: string }) {
  const seasons = await getClubHistory(clubId);

  return (
    <div className="space-y-3">
      <TrophyCase trophies={await getClubMedals(clubId)} large />

      {seasons.length === 0 ? (
        <p className="text-fg-faint pt-2 text-center text-sm font-semibold">
          No finished seasons yet
        </p>
      ) : (
        seasons.map((season) => (
          <section key={season.seasonId}>
            <h3 className="text-brand mb-1 text-[10px] font-black tracking-wider uppercase">
              {season.seasonLabel}
            </h3>
            {season.rows.length === 0 ? (
              <p className="border-line bg-surface text-fg-faint rounded-2xl border px-3 py-2.5 text-sm font-semibold">
                No results
              </p>
            ) : (
              <ul className="divide-line border-line bg-surface divide-y rounded-2xl border px-3">
                {season.rows.map((row) => (
                  <HistoryLine key={row.competitionId} row={row} />
                ))}
              </ul>
            )}
          </section>
        ))
      )}
    </div>
  );
}
