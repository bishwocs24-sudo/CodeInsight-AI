import assert from "node:assert/strict";
import test from "node:test";
import { findingCounts, matchesFinding, sourceLineRange } from "../lib/review-triage.ts";

test("counts immutable findings by severity and reviewer disposition", () => {
  const findings = [{ severity: "high" }, { severity: "low", disposition: "dismissed" }];
  assert.deepEqual(findingCounts(findings), { all: 2, high: 1, medium: 0, low: 1, open: 1, confirmed: 0, dismissed: 1 });
  assert.deepEqual(findings.filter(item => matchesFinding(item, "open")), [findings[0]]);
  assert.deepEqual(findings.filter(item => matchesFinding(item, "dismissed")), [findings[1]]);
});

test("finds source lines with CRLF and Unicode offsets used by the browser", () => {
  assert.deepEqual(sourceLineRange("😀\r\n  next\r\n", 2), { start: 3, end: 9 });
  assert.deepEqual(sourceLineRange("\n", 2), { start: 1, end: 1 });
  assert.equal(sourceLineRange("one", 2), null);
  assert.equal(sourceLineRange("one", 0), null);
});
