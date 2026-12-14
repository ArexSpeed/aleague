import { InfoCard, InfoRow } from "@/components/data/info-card";
import type { ClubPanelData } from "@/sports/speedway/api/club-panel";

/** Aside tab "Details" of a nation. TODO: stadium from nations.json once the data is real. */
export function NationDetails({ team }: { team: ClubPanelData["team"] }) {
  return (
    <InfoCard title="National team">
      <InfoRow label="Nation">
        <span className="font-bold">{team.name}</span>
      </InfoRow>
      <InfoRow label="Code">
        <span className="text-positive font-mono">{team.short}</span>
      </InfoRow>
      <InfoRow label="Home venue">
        <span>National Stadium</span>
      </InfoRow>
    </InfoCard>
  );
}
