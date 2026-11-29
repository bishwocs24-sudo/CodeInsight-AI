type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

export const maxSarifBytes = 2_000_000;

export type ImportedFinding = {
  rule: string;
  level: string;
  message: string;
  path: string;
  line?: number;
  evidence?: string;
  suppressed: boolean;
};

export function readSarif(input: string) {
  if (new TextEncoder().encode(input).length > maxSarifBytes) throw new Error("Choose a report of 2 MB or less.");
  let decoded: unknown;
  try { decoded = JSON.parse(input); } catch { throw new Error("This file contains invalid JSON."); }
  const report = object(decoded);
  if (report.version !== "2.1.0" || !Array.isArray(report.runs) || !report.runs.length)
    throw new Error("Choose a SARIF 2.1.0 report with at least one run.");

  const findings: ImportedFinding[] = [];
  let partial = false;
  for (const entry of report.runs) {
    const run = object(entry);
    const invocations = Array.isArray(run.invocations) ? run.invocations : [];
    partial ||= invocations.some(invocation => {
      const info = object(invocation);
      const properties = object(info.properties);
      return info.executionSuccessful === false || properties.findings_truncated === true
        || (typeof properties.files_skipped === "number" && properties.files_skipped > 0);
    });
    if (!Array.isArray(run.results)) throw new Error("A run is missing its results list.");
    if (findings.length + run.results.length > 2000) throw new Error("Choose a report with at most 2,000 findings.");
    for (const entry of run.results) {
      const finding = object(entry);
      const message = object(finding.message);
      const text = message.text ?? message.markdown;
      if (typeof text !== "string") throw new Error("A finding is missing its message.");
      const first = Array.isArray(finding.locations) ? object(finding.locations[0]) : {};
      const physical = object(first.physicalLocation);
      const uri = object(physical.artifactLocation).uri;
      const region = object(physical.region);
      const snippet = object(region.snippet).text;
      findings.push({
        rule: typeof finding.ruleId === "string" ? finding.ruleId : "Unspecified rule",
        level: typeof finding.level === "string" ? finding.level : "warning",
        path: typeof uri === "string" ? uri : "Location unavailable",
        line: typeof region.startLine === "number" && Number.isSafeInteger(region.startLine) && region.startLine > 0 ? region.startLine : undefined,
        message: text,
        evidence: typeof snippet === "string" ? snippet : undefined,
        suppressed: Array.isArray(finding.suppressions) && finding.suppressions.some(s => object(s).status === "accepted"),
      });
    }
  }
  return { findings, partial };
}
