import assert from "node:assert/strict";
import test from "node:test";
import { readSarif, maxSarifBytes } from "../lib/sarif.ts";

const result = {ruleId: "PY005", level: "warning", message: {text: "Mutable default"},
  locations: [{physicalLocation: {artifactLocation: {uri: "sample.py"}, region: {startLine: 2}}}]};
const serialize = runs => JSON.stringify({version: "2.1.0", runs});

test("reads multiple runs, evidence locations and incomplete coverage", () => {
  const report = readSarif(serialize([{results: []}, {results: [result],
    invocations: [{executionSuccessful: true, properties: {files_skipped: 1}}]}]));
  assert.equal(report.partial, true);
  assert.equal(report.findings[0].path, "sample.py");
  assert.equal(report.findings[0].line, 2);
  assert.equal(report.findings[0].rule, "PY005");
});

test("preserves accepted suppressions and plain-text snippets from hosted exports", () => {
  const item = {...result, suppressions: [{status:"accepted"}], locations: [{physicalLocation: {
    region: {startLine: 1, snippet: {text: "<example>"}}}}]};
  const {findings, partial} = readSarif(serialize([{results: [item]}]));
  assert.equal(partial, false);
  assert.equal(findings[0].evidence, "<example>");
  assert.equal(findings[0].suppressed, true);
});

test("rejects oversized, malformed and unsupported reports", () => {
  for (const input of ["{}", "{", serialize([{}]), serialize([{results:[{}]}]), "x".repeat(maxSarifBytes+1)])
    assert.throws(() => readSarif(input));
  assert.deepEqual(readSarif(serialize([{results: []}])), {findings: [], partial: false});
});
