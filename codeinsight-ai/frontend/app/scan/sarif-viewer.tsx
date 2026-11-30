"use client";

import { useState } from "react";
import { maxSarifBytes, readSarif } from "@/lib/sarif";

export function SarifViewer() {
  const [report, setReport] = useState<ReturnType<typeof readSarif> | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(40);

  async function open(file: File) {
    setError("");
    setReport(null);
    setBusy(true);
    try {
      if (file.size > maxSarifBytes) throw new Error("Choose a report of 2 MB or less.");
      setReport(readSarif(await file.text()));
      setName(file.name);
      setFilter("");
      setCount(40);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this report.");
    } finally { setBusy(false); }
  }

  const query = filter.trim().toLowerCase();
  const visible = report?.findings.filter(f => [f.rule, f.path, f.message, f.level].some(v => v.toLowerCase().includes(query))) ?? [];
  return <details id="pull-request-report" className="queue-panel mt-6 p-5">
    <summary className="cursor-pointer text-xl font-semibold">Open a pull request report</summary>
    <p className="mt-3 text-sm text-slate-300">Extract the SARIF file from the CodeGuard artifact in GitHub Actions. The report opens in your browser.</p>
    <label className="mt-4 block text-sm font-medium">SARIF report
      <input className="mt-2 block max-w-full" type="file" accept=".sarif,.json,application/sarif+json" disabled={busy}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void open(file); }} />
    </label>
    {busy && <p role="status" className="mt-3">Reading report…</p>}
    {error && <p role="alert" className="mt-3 text-rose-300">{error}</p>}
    {report && <div className="mt-4">
      <h3 className="break-all font-semibold">{name}</h3>
      <p className="mt-1 text-sm text-slate-300">{report.findings.length} reported findings</p>
      {report.partial && <p className="mt-2 text-amber-300">This report has incomplete scan coverage.</p>}
      {report.findings.length > 0 && <label className="mt-4 block text-sm">Search findings
        <input type="search" className="mt-1 block w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2"
          value={filter} onChange={e => { setFilter(e.target.value); setCount(40); }} placeholder="File, rule, severity or message" />
      </label>}
      {report.findings.length > 0 && !visible.length && <p className="mt-3">No matching findings.</p>}
      <ul className="mt-3 grid gap-3">{visible.slice(0, count).map((f, i) =>
        <li key={i} className="min-w-0 rounded-md border border-slate-700 p-3">
          <p className="break-all text-xs text-teal-200">{f.level} · {f.rule}{f.suppressed && " · Suppressed"}</p>
          <p className="mt-1 break-words text-sm">{f.message}</p>
          <p className="mt-1 break-all text-xs text-slate-400">{f.path}{f.line && " · line " + f.line}</p>
          {f.evidence && <pre className="mt-2 overflow-x-auto text-xs"><code>{f.evidence}</code></pre>}
        </li>)}</ul>
      {visible.length > count && <button type="button" className="queue-secondary mt-3" onClick={() => setCount(n => n + 40)}>Show more findings</button>}
    </div>}
  </details>;
}
