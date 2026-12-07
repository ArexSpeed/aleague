import type { IndividualDivision } from "@/sports/speedway/types/individual";
import type { GrandPrixRoundView, QualifiedRiderView } from "@/sports/speedway/api/grand-prix";

export function GrandPrixView({
  competition,
  division,
  rounds,
  qualified,
}: {
  competition: "gpe" | "gp";
  division: IndividualDivision;
  rounds: GrandPrixRoundView[];
  qualified: { selectedAt: string; entrants: QualifiedRiderView[] };
}) {
  return (
    <div className="space-y-4 p-3">
      <h2 className="text-lg font-bold">{competition.toUpperCase()}</h2>
      {competition === "gpe" ? (
        <p className="text-sm text-fg-muted">
          GPE · {division} · 20 heats
        </p>
      ) : (
        <div className="space-y-2">
          {rounds.map((round) => (
            <div key={round.id} className="rounded-lg border border-line p-3">
              <span className="font-semibold">Round {round.round}</span>
              <span className="ml-2 text-fg-muted">{round.venue}</span>
            </div>
          ))}
        </div>
      )}
      {competition === "gp" ? (
        <div>
          <h3 className="mb-2 font-semibold">Qualified</h3>
          {qualified.entrants.map((entrant) => (
            <div key={entrant.riderId} className="flex justify-between border-b border-line py-1.5">
              <span>{entrant.name}</span>
              <span className="text-fg-muted">
                {entrant.source === "gpe" ? `GPE ${entrant.gpeRank}` : entrant.source}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
