/** "r1-3" -> "Round 1, group 3", "sf-2" -> "Semi-final 2", "final" -> "Final". */
export function stageLabel(id: string): string {
  const round = /^r(\d+)-(\d+)$/.exec(id);
  if (round) return `Round ${round[1]}, group ${round[2]}`;
  const semi = /^sf-(\d+)$/.exec(id);
  if (semi) return `Semi-final ${semi[1]}`;
  return id === "final" ? "Final" : id;
}
