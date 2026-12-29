import { TabNav } from "@/components/tabs/tab-nav";
import { isOwner } from "@/lib/auth/owner";
import { sportPath } from "@/lib/paths";

/** Tabs of the Home section. Summary is for the owner only; a guest sees no tabs at all. */
export async function HomeTabs({
  sport,
  active,
}: {
  sport: string;
  active: "overview" | "summary";
}) {
  if (!(await isOwner())) return null;

  return (
    <TabNav
      label="Home sections"
      active={active}
      tabs={[
        { id: "overview", label: "Overview", href: sportPath(sport, "home") },
        { id: "summary", label: "Summary", href: sportPath(sport, "season-summary") },
      ]}
    />
  );
}
