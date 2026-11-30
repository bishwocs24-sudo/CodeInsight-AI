export type FindingFilter = "all" | "high" | "medium" | "low" | "open" | "confirmed" | "dismissed";

type Finding = { severity: string; disposition?: "confirmed" | "dismissed" };

export function matchesFinding(finding: Finding, filter: FindingFilter): boolean {
  return filter === "all" || finding.severity === filter || (finding.disposition ?? "open") === filter;
}

export function findingCounts(findings: Finding[]) {
  const counts = { all: findings.length, high: 0, medium: 0, low: 0, open: 0, confirmed: 0, dismissed: 0 };
  for (const finding of findings) {
    const { severity, disposition } = finding;
    if (severity === "high" || severity === "medium" || severity === "low") counts[severity]++;
    counts[disposition ?? "open"]++;
  }
  return counts;
}

export function sourceLineRange(code: string, line: number) {
  if (!Number.isSafeInteger(line) || line < 1) return null;
  // Textarea selection offsets use normalized newlines and UTF-16 code units.
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  const value = lines[line - 1];
  if (value === undefined) return null;
  const start = lines.slice(0, line - 1).reduce((offset, part) => offset + part.length + 1, 0);
  return { start, end: start + value.length };
}
