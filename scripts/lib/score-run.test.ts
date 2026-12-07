import assert from "node:assert/strict";
import { test } from "node:test";
import { postExtractionSchema, type PostExtraction } from "../../src/lib/extraction/schema";
import type { EvalRun } from "./eval-run";
import type { GroundTruthCase } from "./ground-truth";
import { scoreRun, versionBefore } from "./score-run";

const LABEL: PostExtraction = postExtractionSchema.parse({
  is_job_post: false,
  company: { name: null, url: null, description: null, industry: "not_stated" },
  funding_stage: "not_stated",
  yc_batch: null,
  profitable_stated: false,
  contact_type: "not_stated",
  ai_tool_use: "not_stated",
  company_stack: [],
  roles: [],
});

/** The same output as a run made before the field existed would hold. */
function withoutToolUse(output: PostExtraction): Record<string, unknown> {
  return Object.fromEntries(Object.entries(output).filter(([key]) => key !== "ai_tool_use"));
}

const CASE = { id: 1, expected: LABEL } as unknown as GroundTruthCase;

function run(schemaVersion: string, output: unknown): EvalRun {
  return { model: "test", prompt_version: "v0", schema_version: schemaVersion, created_at: "2026-01-01", predictions: [{ id: 1, output }] };
}

test("schema versions compare by number, not as text", () => {
  assert.equal(versionBefore("0.3.0", "0.4.0"), true);
  assert.equal(versionBefore("0.4.0", "0.4.0"), false);
  assert.equal(versionBefore("0.10.0", "0.4.0"), false);
});

test("a run made before a field existed is still usable, and has no score on that field", () => {
  const olderOutput = withoutToolUse(LABEL);
  const score = scoreRun(run("0.3.0", olderOutput), [CASE]);
  assert.deepEqual(score.outputProblems, []);
  assert.deepEqual(score.notMeasured, ["ai_tool_use"]);
  const field = score.report.fields.find((item) => item.field === "ai_tool_use");
  assert.equal(field?.score, null);
  assert.equal(field?.compared, 0);
});

test("a run made with today's schema must give the field", () => {
  const withoutField = withoutToolUse(LABEL);
  assert.equal(scoreRun(run("0.4.0", withoutField), [CASE]).outputProblems.length, 1);
  assert.deepEqual(scoreRun(run("0.4.0", LABEL), [CASE]).notMeasured, []);
});
