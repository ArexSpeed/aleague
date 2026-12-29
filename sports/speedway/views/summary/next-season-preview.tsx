import type { ReactNode } from "react";

import { CLUB_BY_REF, LEAGUE_SEASON, NATIONS } from "@/sports/speedway/data/season";
import type { Rider } from "@/sports/speedway/data/schema";
import { PROGRESSION_SKILLS } from "@/sports/speedway/sim/season-change/progression";
import { loadNextSeason } from "@/sports/speedway/sim/season-change/load-next";

const LEAGUE_NAME = (id: string) =>
  id
    .split("-")
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(" ");
const clubName = (id: string) => CLUB_BY_REF.get(id)?.fullName ?? (id || "Free agent");
const nationName = (code: string) => NATIONS.find((n) => n.code === code)?.name ?? code;
const nameOf = (rider: Rider) => `${rider.firstName} ${rider.lastName}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="border-line rounded-md border p-2">
      <summary className="cursor-pointer text-sm font-bold">{title}</summary>
      <div className="mt-2 overflow-x-auto text-sm">{children}</div>
    </details>
  );
}

function Table({ head, rows }: { head: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <table className="w-full whitespace-nowrap">
      <thead>
        <tr className="text-left text-xs uppercase opacity-60">
          {head.map((label) => (
            <th key={label} className="py-1 pr-3 font-bold">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-line border-t">
            {row.cells.map((cell, i) => (
              <td key={i} className="py-1 pr-3">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What `Start new season` will do. Saves nothing. */
export async function NextSeasonPreview() {
  let next: Awaited<ReturnType<typeof loadNextSeason>>;
  try {
    next = await loadNextSeason();
  } catch (error) {
    console.error("Next season preview failed", error);
    return (
      <p className="text-brand mb-3 text-sm font-semibold">
        Preview failed: {error instanceof Error ? error.message : "unknown error"}
      </p>
    );
  }

  const before = new Map(next.previousRiders.map((rider) => [rider.id, rider]));
  const riders = [...next.riders].sort(
    (a, b) => clubName(a.clubId).localeCompare(clubName(b.clubId)) || a.id.localeCompare(b.id),
  );
  const riderById = new Map(next.riders.map((rider) => [rider.id, rider]));
  const levelOf = (id: string) => LEAGUE_SEASON.competitions.find((c) => c.id === id)!.level;
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

  return (
    <div className="mb-3 flex flex-col gap-2">
      <p className="text-sm font-bold">
        {next.toId.replace("season-", "Season ")} preview · nothing is saved yet
      </p>

      <Section title={`Promotions and relegations (${next.moves.length})`}>
        <Table
          head={["", "Club", "Place", "From", "To"]}
          rows={next.moves.map((move) => ({
            key: move.clubId,
            cells: [
              levelOf(move.to) < levelOf(move.from) ? "▲ Up" : "▼ Down",
              clubName(move.clubId),
              move.place,
              LEAGUE_NAME(move.from),
              LEAGUE_NAME(move.to),
            ],
          }))}
        />
      </Section>

      <Section title={`New juniors (${next.juniors.length})`}>
        <Table
          head={["Rider", "Club", "Nation", "Age", "STR", "TEC", "FIG", "REF", "CON"]}
          rows={next.juniors.map((rider) => ({
            key: rider.id,
            cells: [
              nameOf(rider),
              clubName(rider.clubId),
              nationName(rider.nation ?? ""),
              rider.age,
              ...PROGRESSION_SKILLS.map((skill) => rider[skill]),
            ],
          }))}
        />
      </Section>

      <Section title={`Age and skill changes (${riders.length} riders)`}>
        <Table
          head={["Rider", "Club", "Age", "STR", "TEC", "FIG", "REF", "CON"]}
          rows={riders.map((rider) => {
            const old = before.get(rider.id)!;
            return {
              key: rider.id,
              cells: [
                nameOf(rider),
                clubName(rider.clubId),
                rider.age,
                ...PROGRESSION_SKILLS.map((skill) => (
                  <span key={skill}>
                    {rider[skill]}{" "}
                    <span className="text-xs opacity-60">{signed(rider[skill] - old[skill])}</span>
                  </span>
                )),
              ],
            };
          })}
        />
      </Section>

      <Section title="Groups and seeds">
        <ul className="flex flex-col gap-1">
          {Object.entries(next.nationGamesGroups).map(([group, codes]) => (
            <li key={group}>
              <b>Nation Games {group}:</b> {codes.map(nationName).join(", ")}
            </li>
          ))}
          <li>
            <b>SuperCup defender:</b> {clubName(next.carryOver.superCupDefender)}
          </li>
          {(["open", "junior"] as const).map((division) => (
            <li key={division}>
              <b>Grand Prix {division}, previous top:</b>{" "}
              {next.carryOver.grandPrixTop[division]
                .map((id) => {
                  const rider = riderById.get(id);
                  return rider ? nameOf(rider) : id;
                })
                .join(", ")}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
